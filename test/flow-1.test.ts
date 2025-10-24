import { expect } from "chai";
import { network } from "hardhat";
import { describe } from "node:test";
import { parseGwei, parseEther } from "viem";
import { it } from "node:test";

// ABIs
import ArtChainRegistryABI from "../artifacts/contracts/ArtChainRegistry.sol/ArtChainRegistry.json";
import ArtChainFractionalRoyaltyABI from "../artifacts/contracts/ArtChainFractionalRoyalty.sol/ArtChainFractionalRoyalty.json";

describe("ArtChain Flow 1: Music Upload & Tokenization", function () {
  const ADDRESSES = {
    ArtChainRegistry: "0x86d531293e42e338415aD5a93acBc9b99c1De52a",
    ArtChainMarket: "0xD8e079CFC2A35b29B70E78266810BE48f5aa2aA2",
    ArtChainStreaming: "0x3FA37876DF6D6406f86F9347a26225Fb26905Bd9",
    ArtChainFractionalRoyalty: "0xdf58cC8f3b6fD8764b1502AF1cf1CFDEE9fCc049",
  } as const;

  // Cache for contract instances and wallets
  let contractCache: any = {
    artChainRegistry: null,
    artChainMarket: null,
    artChainStreaming: null,
    artChainFractionalRoyalty: null,
    publicClient: null,
    wallet: null,
  };

  // Initialize the contracts and wallets once
  async function getContractsAndWallets() {
    if (contractCache.artChainRegistry !== null) {
      return contractCache;
    }

    const { viem } = await network.connect();
    const [wallet] = await viem.getWalletClients();

    // console.log(wallets);
    const publicClient = await viem.getPublicClient();

    const artChainRegistry = await viem.getContractAt("ArtChainRegistry", ADDRESSES.ArtChainRegistry);
    const artChainMarket = await viem.getContractAt("ArtChainMarket", ADDRESSES.ArtChainMarket);
    const artChainStreaming = await viem.getContractAt("ArtChainStreaming", ADDRESSES.ArtChainStreaming);
    const artChainFractionalRoyalty = await viem.getContractAt(
      "ArtChainFractionalRoyalty",
      ADDRESSES.ArtChainFractionalRoyalty
    );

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

  it("Should register a music track and verify it", async function () {
    const { artChainRegistry, publicClient, artistWallet, wallet } = await getContractsAndWallets();

    const owner = wallet;
    const artist = wallet;

    const mockIpfsCid = "ipfs://QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";

    const musicMetadata = {
      title: "Fight Back",
      artistName: "NEFFEX",
      collaborators: [],
      genre: "EDM",
      releaseData: BigInt(Date.now()),
      isVerified: false,
      artistAddress: artist.account.address,
      streamRate: parseGwei("1"), // 1 gwei per stream
    };

    console.log("Registering music track...");

    const registerTx = await artChainRegistry.write.registerMusic(
      [
        mockIpfsCid,
        1000n, // 10% royalty
        musicMetadata,
        parseGwei("1"),
      ],
      { account: artist.account }
    );

    //mine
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

    expect(musicRegisteredEvents.length).to.be.greaterThan(0, "MusicRegistered event not emitted");

    const tokenId = (musicRegisteredEvents[0] as any).args?.tokenId;
    console.log(`Track registered with token ID: ${tokenId}`);

    const tokenOwner = await artChainRegistry.read.ownerOf([tokenId]);
    expect(tokenOwner.toLowerCase()).to.equal(artist.account.address.toLowerCase(), "Artist is not the track owner");

    const trackMetadata = await artChainRegistry.read.getMusicMetadata([tokenId]);
    expect(trackMetadata.title).to.equal("Fight Back", "Track title doesn't match");

    console.log("Track owner and metadata verified");

    console.log("Verifying track...");
    const verifyTx = await artChainRegistry.write.verifyMusic([tokenId], { account: owner.account });

    await publicClient.waitForTransactionReceipt({
      hash: verifyTx,
    });

    console.log(`Track verification transaction: ${verifyTx}`);

    const updatedMetadata = await artChainRegistry.read.getMusicMetadata([tokenId]);
    expect(updatedMetadata.isVerified).to.be.true, "Track was not verified";

    console.log("Track verified successfully");

    return tokenId;
  });

  it("Should create royalty tokens for a registered track", async function () {
    const { artChainRegistry, artChainFractionalRoyalty, publicClient, wallet } = await getContractsAndWallets();

    const artist = wallet;

    const mockIpfsCid = "ipfs://QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";

    const musicMetadata = {
      title: "Royalty Tokenization Test",
      artistName: "Test Artist",
      collaborators: [],
      genre: "Electronic",
      releaseData: BigInt(Date.now()),
      isVerified: false,
      artistAddress: artist.account.address,
      streamRate: parseGwei("1"), // 1 gwei per stream
    };

    console.log("Registering music track for royalty tokenization...");

    const registerTx = await artChainRegistry.write.registerMusic(
      [
        mockIpfsCid,
        1000n, // 10% royalty
        musicMetadata,
        parseGwei("1"), // 1 gwei per stream
      ],
      { account: artist.account }
    );

    const registerTxReceipt = await publicClient.waitForTransactionReceipt({
      hash: registerTx,
    });

    console.log(`Track registration transaction: ${registerTx}`);

    const musicRegisteredEvents = await publicClient.getContractEvents({
      address: ADDRESSES.ArtChainRegistry,
      abi: ArtChainRegistryABI.abi,
      eventName: "MusicRegistered",
      fromBlock: registerTxReceipt.blockNumber,
      toBlock: registerTxReceipt.blockNumber,
    });

    const tokenId = (musicRegisteredEvents[0] as any).args?.tokenId;
    console.log(`Track registered with token ID: ${tokenId}`);

    console.log("Creating royalty tokens...");

    const createRoyaltyTx = await artChainFractionalRoyalty.write.createRoyaltyToken(
      [tokenId, "Royalty Test Token", "RTT", 3000n, parseEther("1000")],
      { account: artist.account }
    );

    const createRoyaltyTxReceipt = await publicClient.waitForTransactionReceipt({
      hash: createRoyaltyTx,
    });

    console.log(`Royalty token creation transaction: ${createRoyaltyTx}`);

    const royaltyTokenCreatedEvents = await publicClient.getContractEvents({
      address: ADDRESSES.ArtChainFractionalRoyalty,
      abi: ArtChainFractionalRoyaltyABI.abi,
      eventName: "RoyaltyTokenCreated",
      fromBlock: createRoyaltyTxReceipt.blockNumber,
      toBlock: createRoyaltyTxReceipt.blockNumber,
    });

    expect(royaltyTokenCreatedEvents.length).to.be.greaterThan(0, "RoyaltyTokenCreated event not emitted");

    const royaltyTokenAddress = (royaltyTokenCreatedEvents[0] as any).args?.tokenAddress;
    console.log(`Royalty token created at address: ${royaltyTokenAddress}`);

    const royaltyTokenInfo = await artChainFractionalRoyalty.read.getRoyaltyTokenInfo([tokenId]);

    expect(royaltyTokenInfo.tokenAddress.toLowerCase()).to.equal(
      royaltyTokenAddress.toLowerCase(),
      "Royalty token address doesn't match"
    );

    expect(royaltyTokenInfo.percentageTokenized).to.equal(3000n, "Percentage tokenized doesn't match");

    expect(royaltyTokenInfo.isActive).to.be.true, "Royalty token is not active";

    console.log("Royalty token verified successfully");
    console.log("Percentage tokenized:", royaltyTokenInfo.percentageTokenized.toString());
  });

  it("Should create a listing on the secondary market", async function () {
    const { artChainRegistry, artChainMarket, publicClient, wallet } = await getContractsAndWallets();

    const artist = wallet;

    // First, register a music track
    const mockIpfsCid = "ipfs://QmMarketTestTrack";

    const musicMetadata = {
      title: "Market Test Track",
      artistName: "Test Artist",
      collaborators: [],
      genre: "Electronic",
      releaseData: BigInt(Date.now()),
      isVerified: false,
      artistAddress: artist.account.address,
      streamRate: parseGwei("1"), // 1 gwei per stream
    };

    console.log("Registering music track for marketplace testing...");

    const registerTx = await artChainRegistry.write.registerMusic(
      [
        mockIpfsCid,
        1000n, // 10% royalty
        musicMetadata,
        parseGwei("1"), // 1 gwei per stream
      ],
      { account: artist.account }
    );

    const registerTxReceipt = await publicClient.waitForTransactionReceipt({
      hash: registerTx,
    });

    // Get token ID from events
    const musicRegisteredEvents = await publicClient.getContractEvents({
      address: ADDRESSES.ArtChainRegistry,
      abi: ArtChainRegistryABI.abi,
      eventName: "MusicRegistered",
      fromBlock: registerTxReceipt.blockNumber,
      toBlock: registerTxReceipt.blockNumber,
    });

    const tokenId = (musicRegisteredEvents[0] as any).args?.tokenId;
    console.log(`Track registered with token ID: ${tokenId}`);

    // Approve the market contract to transfer the NFT
    console.log("Approving market contract to transfer NFT...");
    const approveTx = await artChainRegistry.write.approve([ADDRESSES.ArtChainMarket, tokenId], {
      account: artist.account,
    });

    await publicClient.waitForTransactionReceipt({
      hash: approveTx,
    });

    console.log(`Approval transaction: ${approveTx}`);

    // List the NFT on the market
    console.log("Listing track on the marketplace...");
    const listPrice = parseEther("0.1"); // 0.1 ETH

    const listTx = await artChainMarket.write.listMusic([tokenId, listPrice], { account: artist.account });

    const listTxReceipt = await publicClient.waitForTransactionReceipt({
      hash: listTx,
    });

    console.log(`Listing transaction: ${listTx}`);

    // Get listing information
    const listing = await artChainMarket.read.getListing([tokenId]);

    expect(listing.seller.toLowerCase()).to.equal(artist.account.address.toLowerCase(), "Seller address doesn't match");

    expect(listing.price).to.equal(listPrice, "Listing price doesn't match");
    expect(listing.isActive).to.be.true, "Listing is not active";

    console.log("Track successfully listed on the marketplace");
    console.log("Listing price:", listing.price.toString());
  });
});
