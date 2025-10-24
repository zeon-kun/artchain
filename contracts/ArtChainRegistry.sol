// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/common/ERC2981.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ArtChainRegistry
 * @dev Registry for music tracks with royalty functionality
 */
contract ArtChainRegistry is ERC721URIStorage, ERC2981, Ownable {
    uint256 private _tokenIds;

    struct MusicMetadata {
        string title;
        string artistName;
        string[] collaborators;
        string genre;
        uint256 releaseData;
        bool isVerified;
        address payable artistAddress;
        uint256 streamRate; // per-stream in wei
    }

    // tokenId to metadata
    mapping(uint256 => MusicMetadata) private _musicMetadata;

    // artist address to their tracks
    mapping(address => uint256[]) private _artistTracks;

    // Events
    event MusicRegistered(uint256 tokenId, address artist, string title);
    event MusicVerified(uint256 tokenId);
    event StreamRateUpdated(uint256 tokenId, uint256 newRate);

    constructor() ERC721("Artchain Music", "ARTC") Ownable(msg.sender) {}

    /**
     * @dev Check if a token exists (replacement for _exists)
     * @param tokenId The token ID to check
     * @return bool Whether the token exists
     */
    function _tokenExists(uint256 tokenId) internal view returns (bool) {
        return _ownerOf(tokenId) != address(0);
    }

    /**
     * @dev Register a new music track
     * @param tokenURI URI for track metadata (IPFS link)
     * @param royaltyPercentage Royalty percentage for sales (in basis points: 100 = 1%)
     * @param metadata Music track details
     * @param streamRate Per-stream payment rate in wei
     * @return tokenId The newly minted token ID
     */
    function registerMusic(
        string memory tokenURI,
        uint96 royaltyPercentage,
        MusicMetadata memory metadata,
        uint256 streamRate
    ) public returns (uint256) {
        _tokenIds++;
        uint256 newTokenId = _tokenIds;

        if (metadata.artistAddress == address(0)) {
            metadata.artistAddress = payable(msg.sender);
        }

        _mint(msg.sender, newTokenId);
        _setTokenURI(newTokenId, tokenURI);

        _setTokenRoyalty(newTokenId, metadata.artistAddress, royaltyPercentage);

        metadata.streamRate = streamRate;
        _musicMetadata[newTokenId] = metadata;

        _artistTracks[msg.sender].push(newTokenId);

        emit MusicRegistered(newTokenId, msg.sender, metadata.title);

        return newTokenId;
    }

    /**
     * @dev Verify a music track (only contract owner can do this)
     * @param tokenId The token ID to verify
     */
    function verifyMusic(uint256 tokenId) public onlyOwner {
        require(_tokenExists(tokenId), "ArtChainRegistry: Token does not exist");

        _musicMetadata[tokenId].isVerified = true;

        emit MusicVerified(tokenId);
    }

    /**
     * @dev Update the streaming rate for a track (only owner of the track)
     * @param tokenId The token ID
     * @param newRate New per-stream rate in wei
     */
    function updateStreamRate(uint256 tokenId, uint256 newRate) public {
        require(_tokenExists(tokenId), "ArtChainRegistry: Token does not exist");
        require(ownerOf(tokenId) == msg.sender, "ArtChainRegistry: Only track owner can update rate");

        _musicMetadata[tokenId].streamRate = newRate;

        emit StreamRateUpdated(tokenId, newRate);
    }

    /**
     * @dev Get music metadata
     * @param tokenId Token ID
     * @return Metadata structure for the music
     */
    function getMusicMetadata(uint256 tokenId) public view returns (MusicMetadata memory) {
        require(_tokenExists(tokenId), "ArtChainRegistry: Token does not exist");
        return _musicMetadata[tokenId];        
    }

    /**
     * @dev Get the streaming rate for a track
     * @param tokenId The token ID
     * @return The per-stream rate in wei
     */
    function getStreamRate(uint256 tokenId) public view returns (uint256) {
        require(_tokenExists(tokenId), "ArtChainRegistry: Token does not exist");
        return _musicMetadata[tokenId].streamRate;
    }

    /**
     * @dev Get all tracks by an artist
     * @param artist The artist's address
     * @return Array of token IDs
     */
    function getArtistTracks(address artist) public view returns (uint256[] memory) {
        return _artistTracks[artist];
    }

    // override
    function supportsInterface(bytes4 interfaceId) public view override(ERC721URIStorage, ERC2981) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}