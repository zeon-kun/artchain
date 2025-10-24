// import { network } from "hardhat";

// async function main() {
//   console.log("🔍 Checking ArtChain Contract State on Sepolia 🔍");
//   console.log("===============================================");

//   const { viem } = await network.connect();
//   const publicClient = await viem.getPublicClient();

//   const artChainRegistry = await viem.getContractAt("ArtChainRegistry", "0xe6eCDBCc9ff00dEc073EEAe2Da81f95395eBfF78");
//   const artChainStreaming = await viem.getContractAt("ArtChainStreaming", "0x58E84Af816D93b6c06Dc0b582FCa1817d1dA8435");
//   const artChainMarket = await
//   const registryOwner = await artChainRegistry.read.owner();

//   console.log("\n📋 Contract Ownership:");
//   console.log(`ArtChainRegistry: ${registryOwner}`);
// }

// main().catch((error) => {
//   console.error(error);
//   process.exitCode = 1;
// });
