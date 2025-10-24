import type { HardhatUserConfig } from "hardhat/config";

import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable } from "hardhat/config";
import { hardhat } from "viem/chains";
import hardhatVerify from "@nomicfoundation/hardhat-verify";
import hardhatNetworkHelpersPlugin from "@nomicfoundation/hardhat-network-helpers";

const config: HardhatUserConfig = {
  plugins: [hardhatToolboxViemPlugin, hardhatVerify, hardhatNetworkHelpersPlugin],
  solidity: {
    profiles: {
      default: {
        version: "0.8.28",
      },
      production: {
        version: "0.8.28",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    },
  },
  networks: {
    hardhat: {
      type: "edr-simulated",
      chainType: "l1",
      forking: {
        url: configVariable("SEPOLIA_RPC_URL"),
        blockNumber: 9463127,
      },
    },
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1",
    },
    hardhatOp: {
      type: "edr-simulated",
      chainType: "op",
    },
    sepolia: {
      type: "http",
      chainType: "l1",
      url: configVariable("SEPOLIA_RPC_URL"),
      accounts: [configVariable("SEPOLIA_PRIVATE_KEY")],
    },
  },
  verify: {
    etherscan: {
      apiKey: configVariable("ETHERSCAN_API_KEY"),
    },
  },
  chainDescriptors: {
    11155111: {
      name: "Sepolia",
      blockExplorers: {
        etherscan: {
          name: "Sepolia Ethereum",
          url: "https://sepolia.etherscan.io",
          apiUrl: "https://api.etherscan.io/v2/api", // Use the V2 API URL
        },
      },
    },
  },
};

export default config;
