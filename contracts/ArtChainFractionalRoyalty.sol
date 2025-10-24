// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./ArtChainRegistry.sol";
import "./ArtChainStreaming.sol";
import "./RoyaltyTokenERC20.sol";

/**
 * @title ArtChainFractionalRoyalty
 * @dev ERC20 tokens representing fractional ownership of streaming royalties
 */
contract ArtChainFractionalRoyalty is Ownable {
    ArtChainRegistry public artChainRegistry;
    ArtChainStreaming public artChainStreaming;

    uint256 public platformFee = 200; //2% default

    uint256 public maxTokenizablePercentage = 4900; //49% default

    struct RoyaltyToken {
        address tokenAddress;
        uint256 musicTokenId;
        uint256 percentageTokenized;
        bool isActive;
    }

    mapping(uint256 => RoyaltyToken) private _royaltyTokens;
    mapping(address => uint256) private _pendingRevenue;

    // Events
    event RoyaltyTokenCreated(uint256 indexed musicTokenId, address tokenAddress, uint256 percentageTokenized);
    event StreamingRevenueReceived(uint256 indexed musicTokenId, uint256 amount);
    event StreamingRevenueDistributed(address indexed tokenAddress, uint256 amount);

    constructor(address _artChainRegistry, address _artChainStreaming) Ownable(msg.sender) {
        artChainRegistry = ArtChainRegistry(_artChainRegistry);
        artChainStreaming = ArtChainStreaming(payable(_artChainStreaming));
    }

    /**
     * @dev Create a new royalty token for a music track
     * @param musicTokenId The ID of the music token to create royalties for
     * @param tokenName The name of the royalty token
     * @param tokenSymbol The symbol of the royalty token
     * @param percentageToTokenize The percentage of streaming revenue to tokenize (in basis points)
     * @param initialSupply The initial supply of tokens to mint
     * @return tokenAddress The address of the newly created royalty token
     */
    function createRoyaltyToken(
        uint256 musicTokenId,
        string memory tokenName,
        string memory tokenSymbol,
        uint256 percentageToTokenize,
        uint256 initialSupply
    ) external returns (address) {
        require(artChainRegistry.ownerOf(musicTokenId) == msg.sender, "ArtChainFractionalRoyalty: Not the owner of the music token");

        require(percentageToTokenize <= maxTokenizablePercentage, "ArtChainFractionRoyalty: Cannot tokenize more than the maximum allowed percentage");

        require(_royaltyTokens[musicTokenId].tokenAddress == address(0), "ArtChainFractionRoyalty: Royalty token already exists for this music token");

        RoyaltyTokenERC20 newToken = new RoyaltyTokenERC20(
            tokenName,
            tokenSymbol,
            msg.sender,
            initialSupply
        );

        _royaltyTokens[musicTokenId] = RoyaltyToken({
            tokenAddress: address(newToken),
            musicTokenId: musicTokenId,
            percentageTokenized: percentageToTokenize,
            isActive: true
        });

        emit RoyaltyTokenCreated(musicTokenId, address(newToken), percentageToTokenize);

        return address(newToken);
    }

    /**
     * @dev Process streaming revenue for a specific music token
     * @param musicTokenId The ID of the music token
     */
    function processStreamingRevenue(uint256 musicTokenId) external payable {
        RoyaltyToken storage royaltyToken = _royaltyTokens[musicTokenId];

        require(royaltyToken.isActive, "ArtChainFractionalRoyalty: No active royalty token for this music token");

        uint256 tokenHoldersAmount = (msg.value * royaltyToken.percentageTokenized) / 10000;

        _pendingRevenue[royaltyToken.tokenAddress] += tokenHoldersAmount;

        // for artist
        uint256 artistAmount = msg.value - tokenHoldersAmount;
        address payable artistAddress = payable(artChainRegistry.ownerOf(musicTokenId));

        (bool success, ) = artistAddress.call{value: artistAmount}("");
        require(success, "ArtChainFractionalRoyalty: Failed to send ETH to artist");
        
        emit StreamingRevenueReceived(musicTokenId, msg.value);
    }

    /**
     * @dev Distribute pending revenue to token holders
     * @param tokenAddress The address of the royalty token
     */
    function distributeRevenue(address tokenAddress) external {
        uint256 amount = _pendingRevenue[tokenAddress];

        require(
            amount > 0,
            "ArtChainFractionalRoyalty: No pending revenue to distribute"
        );

        //reset
        _pendingRevenue[tokenAddress] = 0;
        
        RoyaltyTokenERC20 token = RoyaltyTokenERC20(payable(tokenAddress));
        
        (bool success, ) = tokenAddress.call{value: amount}("");
        require(success, "ArtChainFractionalRoyalty: Failed to send ETH to token contract");
        
        // Trigger distribution
        token.distributeRevenue();
        
        emit StreamingRevenueDistributed(tokenAddress, amount);
    }

    /**
     * @dev Get royalty token information for a music token
     * @param musicTokenId The ID of the music token
     * @return The royalty token information
     */
    function getRoyaltyTokenInfo(uint256 musicTokenId) external view returns (RoyaltyToken memory) {
        return _royaltyTokens[musicTokenId];
    }
    
    /**
     * @dev Get pending revenue for a royalty token
     * @param tokenAddress The address of the royalty token
     * @return The pending revenue amount
     */
    function getPendingRevenue(address tokenAddress) external view returns (uint256) {
        return _pendingRevenue[tokenAddress];
    }
    
    /**
     * @dev Update maximum tokenizable percentage (only owner)
     * @param newMaxPercentage New maximum percentage in basis points
     */
    function updateMaxTokenizablePercentage(uint256 newMaxPercentage) external onlyOwner {
        require(
            newMaxPercentage <= 7000,
            "ArtChainFractionalRoyalty: Cannot set maximum above 70%"
        );
        
        maxTokenizablePercentage = newMaxPercentage;
    }
    
    receive() external payable {}
}