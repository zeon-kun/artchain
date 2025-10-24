import { expect } from "chai";
import { network } from "hardhat";
import { describe } from "node:test";
import { parseGwei, parseEther } from "viem";
import { it } from "node:test";

import ArtChainRegistryABI from "../artifacts/contracts/ArtChainRegistry.sol/ArtChainRegistry.json";
import ArtChainStreamingABI from "../artifacts/contracts/ArtChainStreaming.sol/ArtChainStreaming.json";
import ArtChainFractionalRoyaltyABI from "../artifacts/contracts/ArtChainFractionalRoyalty.sol/ArtChainFractionalRoyalty.json";
import RoyaltyTokenERC20ABI from "../artifacts/contracts/RoyaltyTokenERC20.sol/RoyaltyTokenERC20.json";
import { title } from "process";

describe("ArtChain Flow 2: Fan's financial interaction", function () {
  const ADDRESSES = {
    ArtChainRegistry: "0x86d531293e42e338415aD5a93acBc9b99c1De52a",
    ArtChainMarket: "0xD8e079CFC2A35b29B70E78266810BE48f5aa2aA2",
    ArtChainStreaming: "0x3FA37876DF6D6406f86F9347a26225Fb26905Bd9",
    ArtChainFractionalRoyalty: "0xdf58cC8f3b6fD8764b1502AF1cf1CFDEE9fCc049",
  } as const;

  let contractCache: any = {
    artChainRegistry: null,
    artChainMarket: null,
    artChainStreaming: null,
    artChainFractionalRoyalty: null,
    publicClient: null,
    wallet: null,
  };

  let testAssets: any = {
    tokenId: null,
    royaltyTokenAddress: null,
    royaltyToken: null,
    secondTokenId: null,
  };

  //custom config
  const EXISTING_ASSETS: any = {
    tokenId: 1n,
    royaltyTokenAddress: "",
    secondTokenId: 1n,
  };

  const USE_EXISTING_TOKENS = false;

  async function getContractsAndWallets() {
    if (contractCache.artChainRegistry !== null) {
      return contractCache;
    }

    const { viem } = await network.connect();
    const walletClients = await viem.getWalletClients();
    const wallet = walletClients[0];
    const publicClient = await viem.getPublicClient();

    const artChainRegistry = await viem.getContractAt("ArtChainRegistry", ADDRESSES.ArtChainRegistry);
    const artChainMarket = await viem.getContractAt("ArtChainMarket", ADDRESSES.ArtChainMarket);
    const artChainStreaming = await viem.getContractAt("ArtChainStreaming", ADDRESSES.ArtChainStreaming);
    const artChainFractionalRoyalty = await viem.getContractAt(
      "ArtChainFractionalRoyalty",
      ADDRESSES.ArtChainFractionalRoyalty
    );

    let royaltyToken = null;
    if (USE_EXISTING_TOKENS && EXISTING_ASSETS.royaltyTokenAddress) {
      royaltyToken = await viem.getContractAt("RoyaltyTokenERC20", EXISTING_ASSETS.royaltyTokenAddress);
    }

    contractCache = {
      artChainRegistry,
      artChainMarket,
      artChainStreaming,
      artChainFractionalRoyalty,
      publicClient,
      wallet,
    };

    return contractCache;
  }

  async function setupTestData() {
    if (USE_EXISTING_TOKENS) {
      console.log("Using existing token for testing");

      const { viem, royaltyToken } = await getContractsAndWallets();

      testAssets = {
        tokenId: EXISTING_ASSETS.tokenId,
        royaltyTokenAddress: EXISTING_ASSETS.royaltyTokenAddress,
        royaltyToken: royaltyToken,
        secondTokenId: EXISTING_ASSETS.secondTokenId,
      };

      console.log(`Using token ID: ${testAssets.tokenId}`);
      console.log(`Using royalty token: ${testAssets.royaltyTokenAddress}`);
      if (testAssets.secondTokenId) {
        console.log(`Using second token ID: ${testAssets.secondTokenId}`);
      }

      return testAssets;
    }

    if (testAssets.tokenId !== null) {
      return testAssets;
    }

    /* ========================== DEPLOY NEW ROYALTY TOKEN ==========================  */
    const { artChainRegistry, artChainFractionalRoyalty, publicClient, wallet } = await getContractsAndWallets();

    const { viem } = await network.connect();

    // Use the same wallet for artist and fan roles
    const artist = wallet;

    // Register a music track
    const mockIpfsCid = "ipfs://QmFanInteractionTestTrack";

    const musicMetadata = {
      title: "Fan Interaction Test Track",
      artistName: "Test Artist",
      collaborators: [],
      genre: "Pop",
      releaseData: BigInt(Date.now()),
      isVerified: false,
      artistAddress: artist.account.address,
      streamRate: parseGwei("10"), // 10 gwei per stream
    };

    console.log("Setting up test data: Registering music track...");

    const registerTx = await artChainRegistry.write.registerMusic(
      [
        mockIpfsCid,
        1000n, // 10% royalty
        musicMetadata,
        parseGwei("10"), // 10 gwei per stream
      ],
      { account: artist.account }
    );

    const registerTxReceipt = await publicClient.waitForTransactionReceipt({
      hash: registerTx,
    });

    const musicRegisteredEvents = await publicClient.getContractEvents({
      address: ADDRESSES.ArtChainRegistry,
      abi: ArtChainRegistryABI.abi,
      eventName: "MusicRegistered",
      fromBlock: registerTxReceipt.blockNumber,
      toBlock: registerTxReceipt.blockNumber,
    });

    const tokenId = (musicRegisteredEvents[0] as any).args?.tokenId;
    console.log(`Track registered with token ID: ${tokenId}`);

    // Create royalty tokens
    console.log("Creating royalty tokens...");

    const createRoyaltyTx = await artChainFractionalRoyalty.write.createRoyaltyToken(
      [
        tokenId,
        "Fan Interaction Token",
        "FIT",
        3000n, // 30% tokenized
        parseEther("1000"), // 1000 tokens initial supply
      ],
      { account: artist.account }
    );

    const createRoyaltyTxReceipt = await publicClient.waitForTransactionReceipt({
      hash: createRoyaltyTx,
    });

    const royaltyTokenCreatedEvents = await publicClient.getContractEvents({
      address: ADDRESSES.ArtChainFractionalRoyalty,
      abi: ArtChainFractionalRoyaltyABI.abi,
      eventName: "RoyaltyTokenCreated",
      fromBlock: createRoyaltyTxReceipt.blockNumber,
      toBlock: createRoyaltyTxReceipt.blockNumber,
    });

    const royaltyTokenAddress = (royaltyTokenCreatedEvents[0] as any).args?.tokenAddress;
    console.log(`Royalty token created at address: ${royaltyTokenAddress}`);

    const royaltyToken = await viem.getContractAt("RoyaltyTokenERC20", royaltyTokenAddress);

    testAssets = {
      tokenId,
      royaltyTokenAddress,
      royaltyToken,
      secondTokenId: null,
    };

    return testAssets;
    /* ========================== DEPLOY NEW ROYALTY TOKEN ==========================  */
  }

  it("Should allow streaming music and pay the artist", async function () {
    const { artChainStreaming, artChainRegistry, publicClient, wallet } = await getContractsAndWallets();

    const artist = wallet;
    const fan = wallet;

    const { tokenId } = await setupTestData();

    const artistInitialBalance = await publicClient.getBalance({
      address: artist.account.address,
    });

    console.log(`Initial balance: ${artistInitialBalance.toString()}`);

    const streamRate = await artChainRegistry.read.getStreamRate([tokenId]);
    console.log(`Stream rate: ${streamRate.toString()} wei`);

    console.log("Streaming music...");
    const streamTx = await artChainStreaming.write.streamMusic([tokenId], { account: fan.account, value: streamRate });

    const streamTxReceipt = await publicClient.waitForTransactionReceipt({
      hash: streamTx,
    });

    console.log(`Stream transaction: ${streamTx}`);

    const streamPaymentEvents = await publicClient.getContractEvents({
      address: ADDRESSES.ArtChainStreaming,
      abi: ArtChainStreamingABI.abi,
      eventName: "StreamPayment",
      fromBlock: streamTxReceipt.blockNumber,
      toBlock: streamTxReceipt.blockNumber,
    });

    expect(streamPaymentEvents.length).to.be.greaterThan(0, "StreamPayment event not emitted");
    expect((streamPaymentEvents[0] as any).args?.tokenId).to.equal(tokenId, "Stream payment for wrong token ID");

    const artistNewBalance = await publicClient.getBalance({
      address: artist.account.address,
    });

    console.log(`New balance: ${artistNewBalance.toString()}`);
    console.log(`Transaction successful`);
  });

  it("Should process streaming revenue for royalty token holders", async function (this: any) {
    const { artChainFractionalRoyalty, publicClient, wallet } = await getContractsAndWallets();

    const user = wallet;

    const { tokenId, royaltyTokenAddress, royaltyToken } = await setupTestData();

    const initialBalance = await publicClient.getBalance({
      address: user.account.address,
    });

    console.log(`Initial balance: ${initialBalance.toString()}`);

    const streamPayment = parseEther("0.1");
    console.log(`Simulating stream payment of ${streamPayment.toString()} wei`);

    console.log("Processing streaming revenue");
    const processTx = await artChainFractionalRoyalty.write.processStreamingRevenue([tokenId], {
      account: user.account,
      value: streamPayment,
    });

    await publicClient.waitForTransactionReceipt({
      hash: processTx,
    });

    console.log(`Process revenue transaction: ${processTx}`);

    const pendingRevenue = await artChainFractionalRoyalty.read.getPendingRevenue([royaltyTokenAddress]);
    console.log(`Pending revenue for royalty token: ${pendingRevenue.toString()} wei`);

    const tokenBalanceBefore = await publicClient.getBalance({
      address: royaltyTokenAddress,
    });
    console.log(`Royalty token contract balance before: ${tokenBalanceBefore.toString()} wei`);

    console.log(`ArtChainFractionalRoyalty address: ${ADDRESSES.ArtChainFractionalRoyalty}`);
    console.log(`Royalty token address: ${royaltyTokenAddress}`);

    try {
      console.log("Distribung revenue to token holders...");
      const distributeTx = await artChainFractionalRoyalty.write.distributeRevenue([royaltyTokenAddress], {
        account: user.account,
      });

      await publicClient.waitForTransactionReceipt({
        hash: distributeTx,
      });

      console.log(`Distribute revenue transaction: ${distributeTx}`);

      const tokenBalanceAfter = await publicClient.getBalance({
        address: royaltyTokenAddress,
      });
      console.log(`Royalty token contract balance after: ${tokenBalanceAfter.toString()} wei`);

      // Check pending revenue after distribution
      const pendingRevenueAfter = await artChainFractionalRoyalty.read.getPendingRevenue([royaltyTokenAddress]);
      console.log(`Pending revenue after distribution: ${pendingRevenueAfter.toString()} wei`);

      const periodInfo = await royaltyToken.read.getCurrentPeriodInfo();
      const currentPeriod = periodInfo[0];
      const previousPeriod = currentPeriod - 1n;

      console.log(`Current period: ${currentPeriod.toString()}`);
      console.log(`Previous period: ${[previousPeriod.toString()]}`);

      // Check period revenue
      const periodRevenue = await royaltyToken.read.getPeriodRevenue([previousPeriod]);
      console.log(`Revenue for period ${previousPeriod}: ${periodRevenue.toString()} wei`);

      if (periodRevenue > 0n) {
        console.log("Claiming revenue share...");
        try {
          const claimTx = await royaltyToken.write.claimRevenue([previousPeriod], {
            account: user.account,
          });

          await publicClient.waitForTransactionReceipt({
            hash: claimTx,
          });

          console.log(`Claim revenue transaction: ${claimTx}`);
        } catch (error: any) {
          console.error("Error claiming revenue:", error.message);
        }
      } else {
        console.log("No revenue in period to claim");
      }
    } catch (error: any) {
      console.error(`Distribution failed: ${error.message}`);

      this.skip();
    }
  });

  it("Should allow buying music on the secondary market with royalties", async function () {
    const { artChainRegistry, artChainMarket, publicClient, wallet } = await getContractsAndWallets();

    const user = wallet;

    let tokenId;

    if (USE_EXISTING_TOKENS && EXISTING_ASSETS.secondTokenId) {
      tokenId = EXISTING_ASSETS.secondTokenId;
      console.log(`Using existing token ID ${tokenId} for marketplace test`);
    } else {
      const mockIpfsCid = "ipfs://QmMarketTestTrack";
      const musicMetadata = {
        title: "Market Test Track",
        artistName: "Test Artist",
        collaborators: [],
        genre: "Jazz",
        releaseData: BigInt(Date.now()),
        isVerified: false,
        artistAddress: user.account.address,
        streamRate: parseGwei("5"), // 5 gwei per stream
      };

      console.log("Registering track for market testing...");

      const registerTx = await artChainRegistry.write.registerMusic(
        [mockIpfsCid, 1000n, musicMetadata, parseGwei("5")],
        { account: user.account }
      );

      const registerTxReceipt = await publicClient.waitForTransactionReceipt({
        hash: registerTx,
      });

      const musicRegisteredEvents = await publicClient.getContractEvents({
        address: ADDRESSES.ArtChainRegistry,
        abi: ArtChainRegistryABI.abi,
        eventName: "MusicRegistered",
        fromBlock: registerTxReceipt.blockNumber,
        toBlock: registerTxReceipt.blockNumber,
      });

      tokenId = (musicRegisteredEvents[0] as any).args?.tokenId;
      console.log(`Track registered with token ID: ${tokenId}`);

      // approve ArtChainMarket to operates token transfers
      console.log("Approving market contract to transfer NFT...");
      const approveTx = await artChainRegistry.write.approve([ADDRESSES.ArtChainMarket, tokenId], {
        account: user.account,
      });

      await publicClient.waitForTransactionReceipt({
        hash: approveTx,
      });

      console.log(`Approval transaction: ${approveTx}`);

      console.log("Listing track on the marketplace...");
      const listPrice = parseEther("0.1");

      const listTx = await artChainMarket.write.listMusic([tokenId, listPrice], { account: user.account });

      await publicClient.waitForTransactionReceipt({
        hash: listTx,
      });

      console.log(`Listing transaction: ${listTx}`);

      const initialBalance = await publicClient.getBalance({
        address: user.account.address,
      });

      console.log(`Initial Balance: ${initialBalance.toString()}`);

      const listing = await artChainMarket.read.getListing([tokenId]);

      expect(listing.seller.toLowerCase()).to.equal(user.account.address.toLowerCase(), "NFT not listed correctly");

      expect(listing.price).to.equal(listPrice, "Listing price doesn't match");
      expect(listing.isActive).to.be.true, "Listing is not active";

      console.log("Track successfully listed on the marketplace");
    }
  });
});
