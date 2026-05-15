import { expect } from "chai";
import { ethers } from "hardhat";
import { LLMConsensusChain } from "../typechain-types";

describe("LLMConsensusChain", function () {
  let contract: LLMConsensusChain;
  let owner: any;
  let addr1: any;

  const MODELS = [
    "nvidia/nemotron-3-nano",
    "deepseek/deepseek-v4",
    "google/gemma-4",
    "minimax/minimax-m2",
    "qwen/qwen3-coder",
    "meta-llama/llama-3.3",
    "openai/gpt-oss-120b",
  ];

  beforeEach(async function () {
    [owner, addr1] = await ethers.getSigners();
    const LLMConsensusChainFactory = await ethers.getContractFactory("LLMConsensusChain");
    contract = (await LLMConsensusChainFactory.deploy()) as LLMConsensusChain;
    await contract.waitForDeployment();
  });

  it("Should deploy with correct owner", async function () {
    expect(await contract.owner()).to.equal(owner.address);
  });

  it("Should have correct consensus threshold", async function () {
    expect(await contract.CONSENSUS_THRESHOLD()).to.equal(6667);
  });

  it("Should submit valid consensus successfully", async function () {
    const promptHash = ethers.keccak256(ethers.toUtf8Bytes("Is nuclear energy safe?"));
    const answerHash = ethers.keccak256(ethers.toUtf8Bytes("Nuclear energy has strong safety record..."));
    const merkleRoot = ethers.keccak256(ethers.toUtf8Bytes("merkle-root"));
    const sessionId = ethers.keccak256(ethers.toUtf8Bytes("session-001"));

    const tx = await contract.submitConsensus(
      promptHash,
      answerHash,
      merkleRoot,
      8500, // 85% consensus score
      3,    // 3 rounds
      MODELS,
      ["minimax/minimax-m2"], // 1 faulty model
      sessionId
    );

    const receipt = await tx.wait();
    expect(receipt?.status).to.equal(1);
    expect(await contract.getTotalConsensus()).to.equal(1);
  });

  it("Should validate PBFT requirement n >= 3f+1", async function () {
    const [valid, reason] = await contract.validateConsensus(8000, 7, 3);
    // 7 >= 3*3+1 = 10 => FALSE
    expect(valid).to.be.false;
    expect(reason).to.include("PBFT_FAILED");
  });

  it("Should pass PBFT with 7 models and 2 faulty", async function () {
    const [valid, reason] = await contract.validateConsensus(8000, 7, 2);
    // 7 >= 3*2+1 = 7 => TRUE
    expect(valid).to.be.true;
  });

  it("Should reject consensus below threshold", async function () {
    const promptHash = ethers.keccak256(ethers.toUtf8Bytes("test prompt"));
    const answerHash = ethers.keccak256(ethers.toUtf8Bytes("test answer"));
    const merkleRoot = ethers.keccak256(ethers.toUtf8Bytes("merkle"));
    const sessionId = ethers.keccak256(ethers.toUtf8Bytes("session-002"));

    const tx = await contract.submitConsensus(
      promptHash,
      answerHash,
      merkleRoot,
      5000, // 50% - below 66.67% threshold
      1,
      MODELS,
      [],
      sessionId
    );

    await tx.wait();
    const record = await contract.getConsensus(1);
    // finalized should be false since below threshold
    expect(record.finalized).to.be.false;
  });

  it("Should verify consensus answer hash", async function () {
    const answer = "Nuclear energy has strong safety record...";
    const promptHash = ethers.keccak256(ethers.toUtf8Bytes("Is nuclear energy safe?"));
    const answerHash = ethers.keccak256(ethers.toUtf8Bytes(answer));
    const merkleRoot = ethers.keccak256(ethers.toUtf8Bytes("merkle"));
    const sessionId = ethers.keccak256(ethers.toUtf8Bytes("session-003"));

    await contract.submitConsensus(
      promptHash,
      answerHash,
      merkleRoot,
      8000,
      2,
      MODELS,
      [],
      sessionId
    );

    const isValid = await contract.verifyConsensusAnswer(
      1,
      answerHash
    );
    expect(isValid).to.be.true;

    const isInvalid = await contract.verifyConsensusAnswer(
      1,
      ethers.keccak256(ethers.toUtf8Bytes("wrong answer"))
    );
    expect(isInvalid).to.be.false;
  });

  it("Should prevent duplicate session submission", async function () {
    const promptHash = ethers.keccak256(ethers.toUtf8Bytes("test"));
    const answerHash = ethers.keccak256(ethers.toUtf8Bytes("answer"));
    const merkleRoot = ethers.keccak256(ethers.toUtf8Bytes("merkle"));
    const sessionId = ethers.keccak256(ethers.toUtf8Bytes("session-004"));

    await contract.submitConsensus(promptHash, answerHash, merkleRoot, 8000, 1, MODELS, [], sessionId);

    await expect(
      contract.submitConsensus(promptHash, answerHash, merkleRoot, 8000, 1, MODELS, [], sessionId)
    ).to.be.revertedWith("Session already recorded");
  });
});
