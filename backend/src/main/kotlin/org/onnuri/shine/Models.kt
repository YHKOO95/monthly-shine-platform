package org.onnuri.shine

import jakarta.persistence.*
import jakarta.validation.Valid
import jakarta.validation.constraints.*
import org.springframework.data.jpa.repository.JpaRepository
import java.time.Instant
import java.util.UUID

@Entity @Table(name = "image_assets")
class ImageAsset(
    @Id var id: UUID = UUID.randomUUID(),
    @Column(nullable = false, unique = true) var storageKey: String = "",
    @Column(nullable = false) var originalName: String = "",
    @Column(nullable = false) var createdAt: Instant = Instant.now(),
)
@Entity @Table(name = "issues")
class Issue(
    @Id var id: UUID = UUID.randomUUID(),
    @Column(nullable = false, length = 100) var title: String = "",
    @Column(name = "issue_year", nullable = false) var year: Int = 2026,
    @Column(name = "issue_month", nullable = false) var month: Int = 1,
    @Column(nullable = false, length = 5000) var description: String = "",
    @Column(nullable = false) var published: Boolean = false,
    @Column(nullable = false) var updatedAt: Instant = Instant.now(),
)
@Entity @Table(name = "cards")
class Card(
    @Id var id: UUID = UUID.randomUUID(),
    @Column(nullable = false) var issueId: UUID = UUID.randomUUID(),
    @Column(nullable = false) var pageOrder: Int = 0,
    @Column(nullable = false) var assetId: UUID = UUID.randomUUID(),
    @Column(nullable = false, length = 200) var alt: String = "",
    @Column(nullable = false, length = 5000) var description: String = "",
)
@Entity @Table(name = "card_links")
class CardLink(
    @Id var id: UUID = UUID.randomUUID(),
    @Column(nullable = false) var cardId: UUID = UUID.randomUUID(),
    @Column(nullable = false) var linkOrder: Int = 0,
    @Column(nullable = false, length = 80) var label: String = "",
    @Column(nullable = false, length = 2000) var url: String = "",
)
@Entity @Table(name = "app_settings")
class AppSetting(@Id @Column(name = "setting_key", length = 100) var key: String = "", @Column(name = "setting_value", nullable = false) var value: String = "")
interface SettingRepository : JpaRepository<AppSetting, String>
interface IssueRepository : JpaRepository<Issue, UUID> { fun findAllByOrderByYearDescMonthDescUpdatedAtDesc(): List<Issue>; fun findByPublishedTrueOrderByYearDescMonthDescUpdatedAtDesc(): List<Issue> }
interface AssetRepository : JpaRepository<ImageAsset, UUID>
interface CardRepository : JpaRepository<Card, UUID> { fun findByIssueIdOrderByPageOrder(issueId: UUID): List<Card> }
interface LinkRepository : JpaRepository<CardLink, UUID> { fun findByCardIdOrderByLinkOrder(cardId: UUID): List<CardLink> }

data class LinkInput(@field:NotBlank @field:Size(max = 80) val label: String, @field:NotBlank @field:Size(max = 2000) @field:Pattern(regexp = "https?://[^\\s]+") val url: String)
data class CardInput(val assetId: UUID, @field:NotBlank @field:Size(max = 200) val alt: String, @field:Size(max = 5000) val description: String = "", @field:Valid @field:Size(max = 5) val links: List<LinkInput> = emptyList())
data class IssueInput(@field:NotBlank @field:Size(max = 100) val title: String, @field:Min(2000) @field:Max(2100) val year: Int, @field:Min(1) @field:Max(12) val month: Int, @field:Size(max = 5000) val description: String = "", val published: Boolean = false, @field:Valid @field:Size(max = 30) val cards: List<CardInput> = emptyList())
data class CardView(val id: UUID, val assetId: UUID, val imageUrl: String, val alt: String, val description: String, val links: List<LinkInput>)
data class IssueView(val id: UUID, val title: String, val year: Int, val month: Int, val description: String, val published: Boolean, val cards: List<CardView>, val updatedAt: Instant)
