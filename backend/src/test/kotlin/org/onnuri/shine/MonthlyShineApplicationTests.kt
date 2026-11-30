package org.onnuri.shine

import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.test.context.SpringBootTest
import tools.jackson.databind.JsonNode
import tools.jackson.databind.ObjectMapper
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.util.UUID

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = [
    "shine.admin-password=integration-test-password", "shine.admin-password-hash=", "shine.seed-sample=false",
    "spring.datasource.url=jdbc:h2:mem:shine-tests;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH",
    "shine.storage.mode=local", "shine.storage.local-directory=./build/test-uploads",
])
class MonthlyShineApplicationTests {
    @Value("\${local.server.port}") private var port: Int = 0
    @Autowired private lateinit var mapper: ObjectMapper
    private val client = HttpClient.newHttpClient()
    private fun request(method: String, path: String, body: Any? = null, token: String? = null): HttpResponse<String> {
        val builder = HttpRequest.newBuilder(URI("http://localhost:$port$path")).header("Content-Type", "application/json")
        if (token != null) builder.header("Authorization", "Bearer $token")
        builder.method(method, if (body == null) HttpRequest.BodyPublishers.noBody() else HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString())
    }
    private fun json(res: HttpResponse<String>): JsonNode = mapper.readTree(res.body())
    private fun login(): String {
        val res = request("POST", "/api/auth/login", mapOf("password" to "integration-test-password"))
        assertEquals(200, res.statusCode(), res.body())
        return json(res)["token"].asString()
    }
    private fun upload(token: String, data: ByteArray, name: String = "sample.jpg"): HttpResponse<String> {
        val boundary = "shine-${UUID.randomUUID()}"
        val bytes = "--$boundary\r\nContent-Disposition: form-data; name=\"file\"; filename=\"$name\"\r\nContent-Type: image/jpeg\r\n\r\n".toByteArray() + data + "\r\n--$boundary--\r\n".toByteArray()
        val req = HttpRequest.newBuilder(URI("http://localhost:$port/api/admin/assets"))
            .header("Authorization", "Bearer $token").header("Content-Type", "multipart/form-data; boundary=$boundary")
            .POST(HttpRequest.BodyPublishers.ofByteArray(bytes)).build()
        return client.send(req, HttpResponse.BodyHandlers.ofString())
    }
    @Test fun `unauthenticated users cannot access or change admin data`() {
        assertEquals(401, request("GET", "/api/admin/issues").statusCode())
        assertEquals(401, request("POST", "/api/admin/issues", mapOf("title" to "unauthorized")).statusCode())
        assertEquals(401, request("DELETE", "/api/admin/issues/${UUID.randomUUID()}").statusCode())
        assertEquals(200, request("GET", "/api/issues").statusCode())
    }
    @Test fun `upload draft publish edit reorder unpublish delete and logout persist correctly`() {
        val token = login()
        val sample = javaClass.getResourceAsStream("/samples/01.jpg")!!.readBytes()
        val uploaded = upload(token, sample)
        assertEquals(200, uploaded.statusCode(), uploaded.body())
        val assetId = json(uploaded)["id"].asString()
        val media = client.send(HttpRequest.newBuilder(URI("http://localhost:$port${json(uploaded)["imageUrl"].asString()}")).build(), HttpResponse.BodyHandlers.ofByteArray())
        assertEquals(200, media.statusCode()); assertArrayEquals(sample, media.body())
        val draft = mutableMapOf<String, Any>("title" to "27년 1월 월간샤인", "year" to 2027, "month" to 1, "description" to "설명\n둘째 줄", "published" to false, "cards" to listOf(mapOf("assetId" to assetId, "alt" to "표지", "description" to "카드 설명", "links" to listOf(mapOf("label" to "신청하기", "url" to "https://example.com/signup")))))
        val created = request("POST", "/api/admin/issues", draft, token)
        assertEquals(201, created.statusCode(), created.body())
        val id = json(created)["id"].asString()
        assertEquals(404, request("GET", "/api/issues/$id").statusCode())
        assertEquals(200, request("GET", "/api/admin/issues/$id", token = token).statusCode())
        draft["published"] = true
        assertEquals(200, request("PUT", "/api/admin/issues/$id", draft, token).statusCode())
        val published = json(request("GET", "/api/issues/$id"))
        assertEquals("신청하기", published["cards"][0]["links"][0]["label"].asString())
        assertEquals("설명\n둘째 줄", published["description"].asString())
        draft["cards"] = listOf(mapOf("assetId" to assetId, "alt" to "새 표지"), mapOf("assetId" to assetId, "alt" to "두 번째"))
        val edited = request("PUT", "/api/admin/issues/$id", draft, token)
        assertEquals(200, edited.statusCode(), edited.body())
        assertEquals("새 표지", json(edited)["cards"][0]["alt"].asString())
        assertEquals(0, json(edited)["cards"][0]["links"].size())
        draft["published"] = false
        assertEquals(200, request("PUT", "/api/admin/issues/$id", draft, token).statusCode())
        assertEquals(404, request("GET", "/api/issues/$id").statusCode())
        assertEquals(204, request("DELETE", "/api/admin/issues/$id", token = token).statusCode())
        assertEquals(404, request("GET", "/api/admin/issues/$id", token = token).statusCode())
        assertEquals(204, request("POST", "/api/admin/logout", token = token).statusCode())
        assertEquals(401, request("GET", "/api/admin/issues", token = token).statusCode())
    }
    @Test fun `reject invalid image content missing assets empty publications and unsafe URLs`() {
        val token = login()
        assertEquals(400, upload(token, "not an image".toByteArray()).statusCode())
        val input = mutableMapOf<String, Any>("title" to "검증", "year" to 2027, "month" to 1, "published" to true, "cards" to emptyList<Any>())
        assertEquals(400, request("POST", "/api/admin/issues", input, token).statusCode())
        input["cards"] = listOf(mapOf("assetId" to UUID.randomUUID(), "alt" to "없는 이미지"))
        assertEquals(400, request("POST", "/api/admin/issues", input, token).statusCode())
        input["cards"] = listOf(mapOf("assetId" to UUID.randomUUID(), "alt" to "이미지", "links" to listOf(mapOf("label" to "위험한 링크", "url" to "javascript:alert(1)"))))
        assertEquals(400, request("POST", "/api/admin/issues", input, token).statusCode())
        input["month"] = 13
        assertEquals(400, request("POST", "/api/admin/issues", input, token).statusCode())
    }
    @Test fun `failed logins are rate limited`() {
        val sessions = AdminSessions("integration-test-password", "")
        repeat(8) { assertThrows(org.springframework.web.server.ResponseStatusException::class.java) { sessions.login("wrong-password", "isolated-test-ip") } }
        val blocked = assertThrows(org.springframework.web.server.ResponseStatusException::class.java) { sessions.login("integration-test-password", "isolated-test-ip") }
        assertEquals(429, blocked.statusCode.value())
    }
}
