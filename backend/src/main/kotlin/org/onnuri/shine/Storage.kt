package org.onnuri.shine

import org.springframework.beans.factory.annotation.Value
import org.springframework.core.io.ClassPathResource
import org.springframework.core.io.FileSystemResource
import org.springframework.core.io.Resource
import org.springframework.http.CacheControl
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Service
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import org.springframework.web.server.ResponseStatusException
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider
import software.amazon.awssdk.core.sync.RequestBody
import software.amazon.awssdk.regions.Region
import software.amazon.awssdk.services.s3.S3Client
import java.net.URI
import java.nio.file.Files
import java.nio.file.Path
import java.util.UUID
import java.util.concurrent.TimeUnit
import javax.imageio.ImageIO

@Service
class ImageStorage(
    @Value("\${shine.storage.mode}") private val mode: String,
    @Value("\${shine.storage.local-directory}") directory: String,
    @Value("\${shine.storage.endpoint}") endpoint: String,
    @Value("\${shine.storage.region}") region: String,
    @Value("\${shine.storage.bucket}") private val bucket: String,
    @Value("\${shine.storage.access-key}") accessKey: String,
    @Value("\${shine.storage.secret-key}") secretKey: String,
    @Value("\${shine.storage.public-url}") private val publicUrl: String,
) {
    private val root = Path.of(directory).toAbsolutePath().normalize()
    private val s3: S3Client?
    init {
        require(mode in listOf("local", "s3")) { "STORAGE_MODE must be local or s3" }
        s3 = if (mode == "s3") {
            require(listOf(endpoint, bucket, accessKey, secretKey, publicUrl).all { it.isNotBlank() }) { "S3 storage configuration is incomplete" }
            require(URI(publicUrl).scheme == "https" && URI(endpoint).scheme == "https") { "S3 URLs must use HTTPS" }
            S3Client.builder().endpointOverride(URI(endpoint)).region(Region.of(region))
                .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey)))
                .forcePathStyle(true).build()
        } else { Files.createDirectories(root); null }
    }
    fun url(key: String): String = if (key.startsWith("samples/") || mode == "local") "/media/$key" else "${publicUrl.trimEnd('/')}/$key"
    fun put(key: String, bytes: ByteArray, contentType: String) {
        if (s3 != null) s3.putObject({ it.bucket(bucket).key(key).contentType(contentType).cacheControl("public,max-age=31536000,immutable") }, RequestBody.fromBytes(bytes))
        else Files.write(root.resolve(key), bytes)
    }
    fun local(key: String): Resource {
        if (mode != "local" || !Regex("^[a-f0-9-]{36}\\.(jpg|png)$").matches(key)) throw ResponseStatusException(HttpStatus.NOT_FOUND)
        val file = root.resolve(key).normalize()
        if (!file.startsWith(root) || !Files.isRegularFile(file)) throw ResponseStatusException(HttpStatus.NOT_FOUND)
        return FileSystemResource(file)
    }
}

@Service
class AssetService(private val assets: AssetRepository, private val storage: ImageStorage) {
    fun upload(file: MultipartFile): Map<String, Any> {
        if (file.isEmpty || file.size > 15 * 1024 * 1024) throw ResponseStatusException(HttpStatus.BAD_REQUEST, "이미지는 파일당 15MB 이하로 올려 주세요.")
        val bytes = file.bytes
        val input = ImageIO.createImageInputStream(bytes.inputStream()) ?: throw invalidImage()
        val format = input.use { stream ->
            val readers = ImageIO.getImageReaders(stream)
            if (!readers.hasNext()) throw invalidImage()
            val reader = readers.next()
            try {
                val format = reader.formatName.lowercase()
                if (format !in listOf("jpeg", "png")) throw invalidImage()
                reader.input = stream
                val width = reader.getWidth(0); val height = reader.getHeight(0)
                if (width < 1 || height < 1 || width.toLong() * height > 25_000_000) throw ResponseStatusException(HttpStatus.BAD_REQUEST, "이미지 해상도는 2,500만 픽셀 이하여야 해요.")
                reader.read(0) ?: throw invalidImage()
                format
            } catch (e: ResponseStatusException) { throw e }
            catch (_: Exception) { throw invalidImage() }
            finally { reader.dispose() }
        }
        val asset = ImageAsset(storageKey = "${UUID.randomUUID()}.${if (format == "jpeg") "jpg" else "png"}", originalName = (file.originalFilename ?: "image").take(255))
        storage.put(asset.storageKey, bytes, if (format == "jpeg") "image/jpeg" else "image/png")
        assets.saveAndFlush(asset)
        return mapOf("id" to asset.id, "imageUrl" to storage.url(asset.storageKey))
    }
    private fun invalidImage() = ResponseStatusException(HttpStatus.BAD_REQUEST, "올바른 JPG 또는 PNG 이미지를 올려 주세요.")
}

@RestController
class MediaController(private val storage: ImageStorage) {
    @GetMapping("/media/{key}")
    fun image(@PathVariable key: String): ResponseEntity<Resource> = response(storage.local(key), key)
    @GetMapping("/media/samples/{key}")
    fun sample(@PathVariable key: String): ResponseEntity<Resource> {
        if (key !in listOf("01.jpg", "02.jpg", "03.jpg")) throw ResponseStatusException(HttpStatus.NOT_FOUND)
        return response(ClassPathResource("samples/$key"), key)
    }
    private fun response(resource: Resource, key: String) = ResponseEntity.ok()
        .cacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable())
        .contentType(if (key.endsWith(".png")) MediaType.IMAGE_PNG else MediaType.IMAGE_JPEG).body(resource)
}
