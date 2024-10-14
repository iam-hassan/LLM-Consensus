import { ethers } from "ethers";
import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";

// ============================================================
// Blockchain Service: integrates with LLMConsensusChain contract
// ============================================================

const ABI = [
  "function submitConsensus(bytes32 promptHash, bytes32 finalAnswerHash, bytes32 reasoningMerkleRoot, uint256 consensusScore, uint256 roundCount, string[] participatingModels, string[] faultyModels, bytes32 sessionId) returns (uint256)",
  "function validateConsensus(uint256 consensusScore, uint256 participantCount, uint256 faultyCount) view returns (bool valid, string reason)",
  "function getConsensus(uint256 consensusId) view returns (bytes32 promptHash, bytes32 finalAnswerHash, uint256 consensusScore, uint256 roundCount, uint256 participantCount, uint256 faultyCount, uint256 timestamp, bool finalized, string[] participatingModels, string[] faultyModels)",
  "function verifyConsensusAnswer(uint256 consensusId, bytes32 answerHash) view returns (bool)",
  "function getTotalConsensus() view returns (uint256)",
  "event ConsensusSubmitted(uint256 indexed consensusId, bytes32 promptHash, uint256 consensusScore, uint256 timestamp)",
  "event ConsensusFinalized(uint256 indexed consensusId, bytes32 finalAnswerHash, address submitter)",
];

export interface BlockchainSubmitResult {
  success: boolean;
  transactionHash?: string;
  blockNumber?: number;
  gasUsed?: string;
  consensusId?: number;
  promptHash?: string;
  answerHash?: string;
  error?: string;
}

// ============================================================
// Create SHA256 hash of a string (returns hex string)
// ============================================================
export function hashString(input: string): string {
  return "0x" + crypto.createHash("sha256").update(input).digest("hex");
}

// ============================================================
// Build a simple Merkle root from an array of strings
// ============================================================
export function buildMerkleRoot(items: string[]): string {
  if (items.length === 0) return ethers.ZeroHash;

  let hashes = items.map((item) =>
    ethers.keccak256(ethers.toUtf8Bytes(item))
  );

  while (hashes.length > 1) {
    const nextLevel: string[] = [];
    for (let i = 0; i < hashes.length; i += 2) {
      if (i + 1 < hashes.length) {
        const combined = ethers.keccak256(
          ethers.concat([
            ethers.getBytes(hashes[i]),
            ethers.getBytes(hashes[i + 1]),
          ])
        );
        nextLevel.push(combined);
      } else {
        nextLevel.push(hashes[i]);
      }
    }
    hashes = nextLevel;
  }

  return hashes[0];
}

// ============================================================
// Get ethers provider and signer
// ============================================================
function getProviderAndSigner(): {
  provider: ethers.JsonRpcProvider;
  signer: ethers.Wallet;
} {
  const rpcUrl = process.env.ETHEREUM_RPC_URL || "http://127.0.0.1:8545";
  const privateKey = process.env.PRIVATE_KEY;

  if (!privateKey) {
    throw new Error("PRIVATE_KEY environment variable is required");
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const signer = new ethers.Wallet(privateKey, provider);
  return { provider, signer };
}

// ============================================================
// Get contract instance
// ============================================================
function getContract(signer: ethers.Wallet): ethers.Contract {
  const contractAddress = process.env.CONTRACT_ADDRESS;
  if (!contractAddress || contractAddress === "0x0000000000000000000000000000000000000000") {
    throw new Error("CONTRACT_ADDRESS environment variable is not set or is zero address");
  }
  return new ethers.Contract(contractAddress, ABI, signer);
}

// ============================================================
// Submit consensus to Ethereum blockchain
// ============================================================
export async function submitConsensusToBlockchain(
  sessionId: string,
  userPrompt: string,
  finalAnswer: string,
  consensusScore: number, // 0.0 to 1.0
  roundCount: number,
  participatingModels: string[],
  faultyModels: string[],
  reasoningTexts: string[]
): Promise<BlockchainSubmitResult> {
  try {
    const { signer } = getProviderAndSigner();
    const contract = getContract(signer);

    // Build on-chain inputs
    const promptHash = ethers.keccak256(ethers.toUtf8Bytes(userPrompt));
    const answerHash = ethers.keccak256(ethers.toUtf8Bytes(finalAnswer));
    const reasoningMerkleRoot = buildMerkleRoot(reasoningTexts);
    const sessionIdHash = ethers.keccak256(ethers.toUtf8Bytes(sessionId));

    // Convert score to basis points (0-10000)
    const scoreBasisPoints = Math.round(consensusScore * 10000);

    // Validate before submitting
    const [isValid, reason] = await contract.validateConsensus(
      scoreBasisPoints,
      participatingModels.length,
      faultyModels.length
    );

    console.log(`Blockchain validation: ${isValid} - ${reason}`);

    // Submit even if not valid (contract will mark as not finalized)
    const tx = await contract.submitConsensus(
      promptHash,
      answerHash,
      reasoningMerkleRoot,
      scoreBasisPoints,
      roundCount,
      participatingModels,
      faultyModels,
      sessionIdHash
    );

    console.log(`Transaction sent: ${tx.hash}`);
    const receipt = await tx.wait();
    console.log(`Transaction confirmed in block ${receipt.blockNumber}`);

    // Extract consensus ID from event logs
    let consensusId: number | undefined;
    for (const log of receipt.logs) {
      try {
        const parsed = contract.interface.parseLog({
          topics: log.topics as string[],
          data: log.data,
        });
        if (parsed?.name === "ConsensusSubmitted") {
          consensusId = Number(parsed.args[0]);
          break;
        }
      } catch {
        // Ignore unparseable logs
      }
    }

    return {
      success: true,
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString(),
      consensusId,
      promptHash,
      answerHash,
    };
  } catch (err: any) {
    console.error("Blockchain submission error:", err.message);
    return {
      success: false,
      error: err.message,
    };
  }
}

// ============================================================
// Verify a consensus record on chain
// ============================================================
export async function verifyConsensusOnChain(
  consensusId: number,
  expectedAnswerHash: string
): Promise<{ verified: boolean; details: any; error?: string }> {
  try {
    const { signer } = getProviderAndSigner();
    const contract = getContract(signer);

    const isValid = await contract.verifyConsensusAnswer(
      consensusId,
      expectedAnswerHash
    );

    const record = await contract.getConsensus(consensusId);

    return {
      verified: isValid,
      details: {
        consensusId,
        promptHash: record[0],
        finalAnswerHash: record[1],
        consensusScore: Number(record[2]) / 100,
        roundCount: Number(record[3]),
        participantCount: Number(record[4]),
        faultyCount: Number(record[5]),
        timestamp: new Date(Number(record[6]) * 1000).toISOString(),
        finalized: record[7],
        participatingModels: record[8],
        faultyModels: record[9],
      },
    };
  } catch (err: any) {
    return {
      verified: false,
      details: null,
      error: err.message,
    };
  }
}

// ============================================================
// Get total consensus records count
// ============================================================
export async function getTotalConsensusCount(): Promise<number> {
  try {
    const { signer } = getProviderAndSigner();
    const contract = getContract(signer);
    const total = await contract.getTotalConsensus();
    return Number(total);
  } catch {
    return 0;
  }
}
