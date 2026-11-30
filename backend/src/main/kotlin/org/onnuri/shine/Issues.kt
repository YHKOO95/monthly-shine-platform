package org.onnuri.shine

import jakarta.validation.Valid
import org.springframework.boot.ApplicationArguments
import org.springframework.boot.ApplicationRunner
import org.springframework.beans.factory.annotation.Value
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import org.springframework.web.server.ResponseStatusException
import java.net.URI
import java.time.Instant
import java.util.UUID

@Service
@Transactional(readOnly = true)
class IssueService(private val issues: IssueRepository, private val cards: CardRepository, private val links: LinkRepository, private val assets: AssetRepository, private val storage: ImageStorage) {
    fun list(admin: Boolean): List<IssueView> = (if (admin) issues.findAllByOrderByYearDescMonthDescUpdatedAtDesc() else issues.findByPublishedTrueOrderByYearDescMonthDescUpdatedAtDesc()).map { view(it) }
    fun get(id: UUID, admin: Boolean): IssueView {
        val issue = issues.findById(id).orElseThrow { missing() }
        if (!admin && !issue.published) throw missing()
        return view(issue)
    }
    @Transactional
    fun save(id: UUID?, input: IssueInput): IssueView {
        if (input.published && input.cards.isEmpty()) throw ResponseStatusException(HttpStatus.BAD_REQUEST, "공개하려면 이미지를 한 장 이상 등록해 주세요.")
        input.cards.forEach { card ->
            if (!assets.existsById(card.assetId)) throw ResponseStatusException(HttpStatus.BAD_REQUEST, "등록된 이미지를 찾을 수 없어요. 다시 업로드해 주세요.")
            card.links.forEach { link ->
                val uri = try { URI(link.url) } catch (_: Exception) { null }
                if (uri?.scheme !in listOf("http", "https") || uri?.host.isNullOrBlank() || uri.userInfo != null) throw ResponseStatusException(HttpStatus.BAD_REQUEST, "바로가기 링크는 올바른 http(s) 주소여야 해요.")
            }
        }
        val issue = if (id == null) Issue() else issues.findById(id).orElseThrow { missing() }
        issue.title = input.title.trim(); issue.year = input.year; issue.month = input.month
        issue.description = input.description.trim(); issue.published = input.published; issue.updatedAt = Instant.now()
        issues.saveAndFlush(issue)
        removeCards(issue.id)
        input.cards.forEachIndexed { n, c ->
            val card = cards.saveAndFlush(Card(issueId = issue.id, pageOrder = n, assetId = c.assetId, alt = c.alt.trim(), description = c.description.trim()))
            links.saveAll(c.links.mapIndexed { i, l -> CardLink(cardId = card.id, linkOrder = i, label = l.label.trim(), url = l.url.trim()) })
        }
        links.flush()
        return view(issue)
    }
    @Transactional
    fun delete(id: UUID) {
        val issue = issues.findById(id).orElseThrow { missing() }
        removeCards(id); issues.delete(issue)
        // Assets remain stored so a simultaneous editor cannot lose an uploaded image.
    }
    private fun removeCards(id: UUID) {
        val existing = cards.findByIssueIdOrderByPageOrder(id)
        existing.forEach { links.deleteAll(links.findByCardIdOrderByLinkOrder(it.id)) }
        links.flush(); cards.deleteAll(existing); cards.flush()
    }
    private fun view(issue: Issue): IssueView = IssueView(issue.id, issue.title, issue.year, issue.month, issue.description, issue.published,
        cards.findByIssueIdOrderByPageOrder(issue.id).map { card ->
            val asset = assets.findById(card.assetId).orElseThrow { missing() }
            CardView(card.id, card.assetId, storage.url(asset.storageKey), card.alt, card.description, links.findByCardIdOrderByLinkOrder(card.id).map { LinkInput(it.label, it.url) })
        }, issue.updatedAt)
    private fun missing() = ResponseStatusException(HttpStatus.NOT_FOUND, "매거진을 찾을 수 없어요.")
}

@RestController
class IssueController(private val service: IssueService, private val assetService: AssetService) {
    @GetMapping("/api/issues") fun list() = service.list(false)
    @GetMapping("/api/issues/{id}") fun get(@PathVariable id: UUID) = service.get(id, false)
    @GetMapping("/api/admin/issues") fun adminList() = service.list(true)
    @GetMapping("/api/admin/issues/{id}") fun adminGet(@PathVariable id: UUID) = service.get(id, true)
    @PostMapping("/api/admin/issues") fun create(@Valid @RequestBody input: IssueInput): ResponseEntity<IssueView> = service.save(null, input).let { ResponseEntity.created(URI("/api/admin/issues/${it.id}")).body(it) }
    @PutMapping("/api/admin/issues/{id}") fun update(@PathVariable id: UUID, @Valid @RequestBody input: IssueInput) = service.save(id, input)
    @DeleteMapping("/api/admin/issues/{id}") fun delete(@PathVariable id: UUID): ResponseEntity<Void> { service.delete(id); return ResponseEntity.noContent().build() }
    @PostMapping("/api/admin/assets", consumes = ["multipart/form-data"]) fun upload(@RequestPart file: MultipartFile) = assetService.upload(file)
}

@Service
class SampleSeeder(private val issues: IssueRepository, private val assets: AssetRepository, private val settings: SettingRepository, private val service: IssueService, @Value("\${shine.seed-sample}") private val enabled: Boolean) : ApplicationRunner {
    @Transactional
    override fun run(args: ApplicationArguments) {
        if (!enabled || settings.existsById("sample-seeded")) return
        settings.save(AppSetting("sample-seeded", "true"))
        if (issues.count() > 0) return
        val labels = listOf("12월 월간샤인 표지", "샤인 기도제목", "사랑애 나눔")
        val cards = labels.mapIndexed { i, label ->
            val asset = assets.save(ImageAsset(storageKey = "samples/0${i + 1}.jpg", originalName = "sample-0${i + 1}.jpg"))
            CardInput(asset.id, label)
        }
        service.save(null, IssueInput("12월 월간샤인", 2026, 12, "한 해의 마지막 달, 우리 가운데 오신 빛을 기억하며. 함께 기도하고, 함께 걸어가는 샤인의 12월 이야기를 만나보세요.", true, cards))
    }
}
