import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  console.log("Deploying LLMConsensusChain contract...");

  const [deployer] = await ethers.getSigners();
  console.log(`Deployer address: ${deployer.address}`);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Deployer balance: ${ethers.formatEther(balance)} ETH`);

  // Deploy the contract
  const LLMConsensusChain = await ethers.getContractFactory("LLMConsensusChain");
  const contract = await LLMConsensusChain.deploy();

  await contract.waitForDeployment();
  const contractAddress = await contract.getAddress();

  console.log(`LLMConsensusChain deployed to: ${contractAddress}`);

  // Get deployment transaction details
  const deploymentTx = contract.deploymentTransaction();
  if (deploymentTx) {
    const receipt = await deploymentTx.wait();
    console.log(`Transaction hash: ${deploymentTx.hash}`);
    console.log(`Gas used: ${receipt?.gasUsed.toString()}`);
    console.log(`Block number: ${receipt?.blockNumber}`);
  }

  // Write deployment info to file for backend to consume
  const deploymentInfo = {
    contractAddress,
    deployerAddress: deployer.address,
    network: (await ethers.provider.getNetwork()).name,
    chainId: (await ethers.provider.getNetwork()).chainId.toString(),
    deployedAt: new Date().toISOString(),
    transactionHash: deploymentTx?.hash,
  };

  const deploymentPath = path.join(__dirname, "../deployment.json");
  fs.writeFileSync(deploymentPath, JSON.stringify(deploymentInfo, null, 2));
  console.log(`Deployment info written to ${deploymentPath}`);

  // Also write ABI for frontend
  const artifactPath = path.join(
    __dirname,
    "../artifacts/contracts/LLMConsensusChain.sol/LLMConsensusChain.json"
  );

  if (fs.existsSync(artifactPath)) {
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    const abiPath = path.join(__dirname, "../abi.json");
    fs.writeFileSync(abiPath, JSON.stringify(artifact.abi, null, 2));
    console.log(`ABI written to ${abiPath}`);
  }

  console.log("\nDeployment complete!");
  console.log("==================================");
  console.log(`CONTRACT_ADDRESS=${contractAddress}`);
  console.log("==================================");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
