// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title LLMConsensusChain
 * @dev Stores immutable consensus proofs from the multi-LLM consensus system.
 *      Only hashes and metadata are stored on-chain; full reasoning is stored off-chain.
 *
 * PBFT-inspired design:
 *   n >= 3f + 1 where n = total validators, f = faulty validators
 *   With 7 models: n=7, max faulty f=2 (7 >= 3*2+1 = 7)
 */
contract LLMConsensusChain {
    // =========================================================================
    // EVENTS
    // =========================================================================

    event ConsensusSubmitted(
        uint256 indexed consensusId,
        bytes32 promptHash,
        uint256 consensusScore,
        uint256 timestamp
    );

    event ConsensusFinalized(
        uint256 indexed consensusId,
        bytes32 finalAnswerHash,
        address submitter
    );

    event ConsensusRejected(
        uint256 indexed consensusId,
        uint256 consensusScore,
        uint256 threshold
    );

    // =========================================================================
    // STRUCTS
    // =========================================================================

    struct ConsensusRecord {
        uint256 id;
        bytes32 promptHash;          // keccak256 of user prompt
        bytes32 finalAnswerHash;     // keccak256 of final consensus answer
        bytes32 reasoningMerkleRoot; // Merkle root of all reasoning hashes
        uint256 consensusScore;      // Consensus score (0-10000 = 0-100.00%)
        uint256 roundCount;          // Number of deliberation rounds
        uint256 participantCount;    // Total models
        uint256 faultyCount;         // Models flagged as hallucinating
        string[] participatingModels;
        string[] faultyModels;
        uint256 timestamp;
        bool finalized;
        address submitter;
    }

    // =========================================================================
    // STATE VARIABLES
    // =========================================================================

    // Minimum consensus threshold: 66.67% represented as 6667 basis points
    uint256 public constant CONSENSUS_THRESHOLD = 6667;

    // PBFT requirement: n >= 3f + 1
    // With 7 nodes, max tolerable faulty = 2
    uint256 public constant MAX_FAULTY_TOLERANCE = 2;

    uint256 public totalConsensusRecords;
    mapping(uint256 => ConsensusRecord) public consensusRecords;

    // Session ID to consensus ID mapping for deduplication
    mapping(bytes32 => uint256) public sessionToConsensus;

    // Owner for admin functions
    address public owner;

    // =========================================================================
    // MODIFIERS
    // =========================================================================

    modifier onlyOwner() {
        require(msg.sender == owner, "Not authorized");
        _;
    }

    modifier validConsensusId(uint256 consensusId) {
        require(
            consensusId > 0 && consensusId <= totalConsensusRecords,
            "Invalid consensus ID"
        );
        _;
    }

    // =========================================================================
    // CONSTRUCTOR
    // =========================================================================

    constructor() {
        owner = msg.sender;
    }

    // =========================================================================
    // CORE FUNCTIONS
    // =========================================================================

    /**
     * @dev Submit a consensus record for validation and storage.
     *      Validates PBFT threshold and stores immutable proof.
     * @param promptHash keccak256 hash of the user prompt
     * @param finalAnswerHash keccak256 hash of the consensus answer
     * @param reasoningMerkleRoot Merkle root of all reasoning hashes
     * @param consensusScore Score from 0 to 10000 (representing 0.00% to 100.00%)
     * @param roundCount Number of deliberation rounds completed
     * @param participatingModels Array of model IDs that participated
     * @param faultyModels Array of model IDs flagged as hallucinating
     * @param sessionId Unique session identifier for deduplication
     * @return consensusId The ID of the stored consensus record
     */
    function submitConsensus(
        bytes32 promptHash,
        bytes32 finalAnswerHash,
        bytes32 reasoningMerkleRoot,
        uint256 consensusScore,
        uint256 roundCount,
        string[] memory participatingModels,
        string[] memory faultyModels,
        bytes32 sessionId
    ) external returns (uint256 consensusId) {
        // Validate inputs
        require(promptHash != bytes32(0), "Invalid prompt hash");
        require(finalAnswerHash != bytes32(0), "Invalid answer hash");
        require(participatingModels.length > 0, "No participants");
        require(consensusScore <= 10000, "Score out of range");

        // Validate PBFT requirement: n >= 3f + 1
        uint256 n = participatingModels.length;
        uint256 f = faultyModels.length;
        require(n >= 3 * f + 1, "PBFT requirement not met: n < 3f+1");

        // Check for duplicate session
        require(
            sessionToConsensus[sessionId] == 0,
            "Session already recorded"
        );

        // Validate consensus threshold
        if (consensusScore < CONSENSUS_THRESHOLD) {
            totalConsensusRecords++;
            consensusId = totalConsensusRecords;

            consensusRecords[consensusId] = ConsensusRecord({
                id: consensusId,
                promptHash: promptHash,
                finalAnswerHash: finalAnswerHash,
                reasoningMerkleRoot: reasoningMerkleRoot,
                consensusScore: consensusScore,
                roundCount: roundCount,
                participantCount: n,
                faultyCount: f,
                participatingModels: participatingModels,
                faultyModels: faultyModels,
                timestamp: block.timestamp,
                finalized: false,
                submitter: msg.sender
            });

            emit ConsensusRejected(consensusId, consensusScore, CONSENSUS_THRESHOLD);
            return consensusId;
        }

        // Store finalized consensus
        totalConsensusRecords++;
        consensusId = totalConsensusRecords;
        sessionToConsensus[sessionId] = consensusId;

        consensusRecords[consensusId] = ConsensusRecord({
            id: consensusId,
            promptHash: promptHash,
            finalAnswerHash: finalAnswerHash,
            reasoningMerkleRoot: reasoningMerkleRoot,
            consensusScore: consensusScore,
            roundCount: roundCount,
            participantCount: n,
            faultyCount: f,
            participatingModels: participatingModels,
            faultyModels: faultyModels,
            timestamp: block.timestamp,
            finalized: true,
            submitter: msg.sender
        });

        emit ConsensusSubmitted(consensusId, promptHash, consensusScore, block.timestamp);
        emit ConsensusFinalized(consensusId, finalAnswerHash, msg.sender);

        return consensusId;
    }

    /**
     * @dev Validate whether a given consensus score meets the threshold.
     * @param consensusScore The score to validate (0-10000)
     * @param participantCount Total models
     * @param faultyCount Faulty/hallucinating models
     * @return valid Whether the consensus is valid
     * @return reason Human readable reason
     */
    function validateConsensus(
        uint256 consensusScore,
        uint256 participantCount,
        uint256 faultyCount
    ) external pure returns (bool valid, string memory reason) {
        if (participantCount < 3 * faultyCount + 1) {
            return (false, "PBFT_FAILED: n < 3f+1");
        }
        if (consensusScore < CONSENSUS_THRESHOLD) {
            return (false, "THRESHOLD_NOT_MET: Score below 66.67%");
        }
        return (true, "VALID: Consensus meets all requirements");
    }

    /**
     * @dev Store a standalone consensus hash for lightweight verification.
     * @param consensusId The consensus record ID
     * @param additionalHash Additional data hash to store
     */
    function storeConsensusHash(
        uint256 consensusId,
        bytes32 additionalHash
    ) external validConsensusId(consensusId) {
        ConsensusRecord storage record = consensusRecords[consensusId];
        require(record.finalized, "Consensus not finalized");
        require(msg.sender == record.submitter || msg.sender == owner, "Not authorized");

        // The hash is combined with existing hashes for audit trail
        // This creates an immutable link to off-chain data
        emit ConsensusFinalized(
            consensusId,
            keccak256(abi.encodePacked(record.finalAnswerHash, additionalHash)),
            msg.sender
        );
    }

    /**
     * @dev Retrieve a consensus record by ID.
     * @param consensusId The consensus record ID
     */
    function getConsensus(
        uint256 consensusId
    )
        external
        view
        validConsensusId(consensusId)
        returns (
            bytes32 promptHash,
            bytes32 finalAnswerHash,
            uint256 consensusScore,
            uint256 roundCount,
            uint256 participantCount,
            uint256 faultyCount,
            uint256 timestamp,
            bool finalized,
            string[] memory participatingModels,
            string[] memory faultyModels
        )
    {
        ConsensusRecord storage record = consensusRecords[consensusId];
        return (
            record.promptHash,
            record.finalAnswerHash,
            record.consensusScore,
            record.roundCount,
            record.participantCount,
            record.faultyCount,
            record.timestamp,
            record.finalized,
            record.participatingModels,
            record.faultyModels
        );
    }

    /**
     * @dev Verify that a given answer hash matches the stored consensus.
     * @param consensusId The consensus record ID
     * @param answerHash The hash to verify against
     * @return isValid Whether the hash matches
     */
    function verifyConsensusAnswer(
        uint256 consensusId,
        bytes32 answerHash
    ) external view validConsensusId(consensusId) returns (bool isValid) {
        return consensusRecords[consensusId].finalAnswerHash == answerHash;
    }

    /**
     * @dev Get the total number of consensus records stored.
     */
    function getTotalConsensus() external view returns (uint256) {
        return totalConsensusRecords;
    }

    /**
     * @dev Transfer ownership of the contract.
     */
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Invalid address");
        owner = newOwner;
    }
}
