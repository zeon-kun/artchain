// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./ArtChainRegistry.sol";

/**
 * @title ArtChainMarket
 * @dev Secondary market for ArtChain music tokens with royalty enforcement
 */
contract ArtChainMarket is Ownable, ReentrancyGuard {
    ArtChainRegistry public artChainRegistry;

    uint256 public marketFee = 250; //2.5% default

    struct Listing {
        address seller;
        uint256 tokenId;
        uint256 price;
        bool isActive;
    }

    mapping(uint256 => Listing) private _listings;

    // Events
    event MusicListed(uint256 tokenId, address seller, uint256 price);
    event MusicSold(uint256 tokenId, address seller, address buyer, uint256 price);
    event ListingCancelled(uint256 tokenId);
    event MarketFeeUpdated(uint256 newFee);

    constructor(address _artChainRegistry) Ownable(msg.sender) {
        artChainRegistry = ArtChainRegistry(_artChainRegistry);
    }

    /**
     * @dev List a music NFT for sale
     * @param tokenId The token ID to sell
     * @param price The listing price in wei
     */
    function listMusic(uint256 tokenId, uint256 price) external {
        require(price > 0, "ArtChainMarket: Price must be greater than 0");
        require(artChainRegistry.ownerOf(tokenId) == msg.sender, "ArtChainMarket: Not the owner");

        require(
            artChainRegistry.getApproved(tokenId) == address(this) ||
            artChainRegistry.isApprovedForAll(msg.sender, address(this)),
            "ArtChainMarket: Market not approved"
        );

        _listings[tokenId] = Listing({
            seller: msg.sender,
            tokenId: tokenId,
            price: price,
            isActive: true
        });
        
        emit MusicListed(tokenId, msg.sender, price);
    }

    /**
     * @dev Buy a listed music NFT
     * @param tokenId The token ID to buy
     */
    function buyMusic(uint256 tokenId) external payable nonReentrant {
        Listing storage listing = _listings[tokenId];

        require(listing.isActive, "ArtChainMarket: Not for sale");
        require(msg.value >= listing.price, "ArtChainMarket: Insufficient payment");

        address seller = listing.seller;
        uint256 price = listing.price;

        // deact
        listing.isActive = false;

        uint256 marketFeeAmount = (price * marketFee) / 1000;

        // calc royalty
        (address royaltyReceiver, uint256 royaltyAmount) = artChainRegistry.royaltyInfo(tokenId, price);

        // calc seller payment
        uint256 sellerAmount = price - marketFeeAmount - royaltyAmount;

        // transfer nft to buyer
        artChainRegistry.safeTransferFrom(seller, msg.sender, tokenId); 

        if (royaltyAmount > 0) {
            (bool royaltySuccess,) = payable(royaltyReceiver).call{value: royaltyAmount}("");
            require(royaltySuccess, "ArtChainMarket: Royalty payment failed");
        }

        (bool sellerSuccess,) = payable(seller).call{value: sellerAmount}("");
        require(sellerSuccess, "ArtChainMarket: Seller payment failed");

        if (msg.value > price) {
            (bool refundSuccess,) = payable(msg.sender).call{value: msg.value - price}("");
            require(refundSuccess, "ArtChainMarket: Refund failed");
        }

        emit MusicSold(tokenId, seller, msg.sender, price);
    }

    /**
     * @dev Cancel a listing
     * @param tokenId The token ID to cancel
     */
    function cancelListing(uint256 tokenId) external {
        Listing storage listing = _listings[tokenId];
        
        require(listing.isActive, "ArtChainMarket: Not listed");
        require(listing.seller == msg.sender, "ArtChainMarket: Not the seller");
        
        listing.isActive = false;
        
        emit ListingCancelled(tokenId);
    }

    /**
     * @dev Get listing information
     * @param tokenId The token ID
     * @return The listing information
     */
    function getListing(uint256 tokenId) external view returns (Listing memory) {
        return _listings[tokenId];
    }

    /**
     * @dev Update market fee (only owner)
     * @param newFee New market fee in basis points
     */
    function updateMarketFee(uint256 newFee) external onlyOwner {
        require(newFee <= 500, "ArtChainMarket: Fee cannot exceed 5%");
        marketFee = newFee;
        emit MarketFeeUpdated(newFee);
    }

    /**
     * @dev Withdraw platform fees (only owner)
     */
    function withdrawMarketFees() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "ArtChainMarket: No fees to withdraw");
        
        (bool success,) = payable(owner()).call{value: balance}("");
        require(success, "ArtChainMarket: Fee withdrawal failed");
    }

    receive() external payable {}
}