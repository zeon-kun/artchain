import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("ArtChain", (m) => {
  const artChainRegistry = m.contract("ArtChainRegistry");

  const preservationFund = "0x821e2294f4413f88a458299914db394ea3471c64";
  const artChainStreaming = m.contract("ArtChainStreaming", [artChainRegistry, preservationFund]);

  const artChainMarket = m.contract("ArtChainMarket", [artChainRegistry]);

  const artChainFractionalRoyalty = m.contract("ArtChainFractionalRoyalty", [artChainRegistry, artChainStreaming]);

  return {
    artChainRegistry,
    artChainStreaming,
    artChainMarket,
    artChainFractionalRoyalty,
  };
});
