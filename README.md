# Front Note

This project is submitted through OJK-EKRAF Hackathon. For our detailed ideation it can be accessed through this link

https://drive.google.com/file/d/1Z07mYTzOO84B62cA1m04qbJIhTnxdFpU/view?usp=sharing

# Project Structure

```
artchain/
├── artifacts/                  # Compiled contract artifacts (ABIs, bytecode)
│
├── cache/                      # Hardhat's cache for faster compilation
│
├── contracts/                  # Smart contracts
│   ├── ArtChainFractionalRoyalty.sol   # Handles fractional royalty distribution for artists
│   ├── ArtChainMarket.sol              # Marketplace for buying/selling digital art
│   ├── ArtChainRegistry.sol            # Registry for art ownership and provenance
│   ├── ArtChainStreaming.sol           # Streaming-based revenue for art content
│   └── RoyaltyTokenERC20.sol           # ERC20 token for royalty distribution
│
├── ignition/                   # Hardhat Ignition deployment system
│   ├── deployments/            # Deployment configurations and history
│   └── modules/
│       └── artchain.ts         # Ignition module defining deployment process
│
├── node_modules/               # External dependencies
│
├── scripts/                    # Utility scripts
│
├── test/                       # Test files
│   ├── flow-1.test.ts          # Test scenarios for first user flow
│   └── flow-2.test.ts          # Test scenarios for second user flow
│
├── .gitignore                  # Git ignore configuration
├── hardhat.config.ts           # Hardhat configuration
├── package-lock.json           # Exact dependency versions
├── package.json                # Project dependencies and scripts
├── README.md                   # Project documentation
├── remappings.txt              # Solidity import remappings
└── tsconfig.json               # TypeScript configuration
```

# Verified Smart Contract Addresses

```
================= SMART CONTRACT ADDRESSS =================
Accessible at sepolia testnet block explorer : https://sepolia.etherscan.io/

Deployed Addresses>>

ArtChain#ArtChainRegistry - 0x86d531293e42e338415aD5a93acBc9b99c1De52a
ArtChain#ArtChainMarket - 0xD8e079CFC2A35b29B70E78266810BE48f5aa2aA2
ArtChain#ArtChainStreaming - 0x3FA37876DF6D6406f86F9347a26225Fb26905Bd9
ArtChain#ArtChainFractionalRoyalty - 0xdf58cC8f3b6fD8764b1502AF1cf1CFDEE9fCc049
```
