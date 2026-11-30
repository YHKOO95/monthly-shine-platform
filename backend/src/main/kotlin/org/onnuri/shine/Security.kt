package org.onnuri.shine

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter
import org.springframework.stereotype.Service
import org.springframework.web.bind.annotation.*
import org.springframework.web.filter.OncePerRequestFilter
import org.springframework.web.server.ResponseStatusException
import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Instant
import java.util.Base64
import java.util.concurrent.ConcurrentHashMap

@Service
class AdminSessions(
    @Value("\${shine.admin-password}") password: String,
    @Value("\${shine.admin-password-hash}") passwordHash: String,
) {
    private val encoder = BCryptPasswordEncoder(12)
    private val hash: String
    private val sessions = ConcurrentHashMap<String, Instant>()
    private data class Attempts(var count: Int, val expires: Instant)
    private val attempts = ConcurrentHashMap<String, Attempts>()
    init {
        require(passwordHash.isNotBlank() || password.toByteArray().size in 12..72) {
            "Set ADMIN_PASSWORD (12–72 UTF-8 bytes) or ADMIN_PASSWORD_HASH (bcrypt) before starting."
        }
        require(passwordHash.isBlank() || passwordHash.matches(Regex("^\\$2[aby]\\$\\d{2}\\$.{53}$"))) { "ADMIN_PASSWORD_HASH must be a bcrypt hash." }
        hash = passwordHash.ifBlank { encoder.encode(password)!! }
    }
    private fun digest(token: String): String = Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-256").digest(token.toByteArray()))
    @Synchronized fun login(password: String, ip: String): String {
        val now = Instant.now()
        attempts.entries.removeIf { it.value.expires.isBefore(now) }
        sessions.entries.removeIf { it.value.isBefore(now) }
        if (attempts.size > 10000) throw ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "잠시 후 다시 시도해 주세요.")
        val attempt = attempts.computeIfAbsent(ip) { Attempts(0, now.plusSeconds(900)) }
        if (attempt.count >= 8) throw ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "로그인 시도가 많아요. 15분 후 다시 시도해 주세요.")
        if (password.toByteArray().size > 72 || !encoder.matches(password, hash)) {
            attempt.count++
            throw ResponseStatusException(HttpStatus.UNAUTHORIZED, "비밀번호가 올바르지 않아요.")
        }
        attempts.remove(ip)
        if (sessions.size >= 256) sessions.entries.minByOrNull { it.value }?.let { sessions.remove(it.key) }
        val token = Base64.getUrlEncoder().withoutPadding().encodeToString(ByteArray(32).also { SecureRandom().nextBytes(it) })
        sessions[digest(token)] = now.plusSeconds(8 * 60 * 60)
        return token
    }
    fun valid(token: String): Boolean {
        if (token.length != 43) return false
        val key = digest(token)
        val expiry = sessions[key] ?: return false
        if (expiry.isBefore(Instant.now())) { sessions.remove(key); return false }
        return true
    }
    fun logout(token: String) { sessions.remove(digest(token)) }
}

@Configuration
class SecurityConfig(private val sessions: AdminSessions) {
    @Bean fun filterChain(http: HttpSecurity): SecurityFilterChain {
        val tokenFilter = object : OncePerRequestFilter() {
            override fun doFilterInternal(request: HttpServletRequest, response: HttpServletResponse, chain: FilterChain) {
                val token = request.getHeader("Authorization")?.removePrefix("Bearer ")
                if (token != null && sessions.valid(token)) {
                    val context = SecurityContextHolder.createEmptyContext()
                    context.authentication = UsernamePasswordAuthenticationToken("admin", null, listOf(SimpleGrantedAuthority("ROLE_ADMIN")))
                    SecurityContextHolder.setContext(context)
                }
                chain.doFilter(request, response)
            }
        }
        // Bearer tokens are sent explicitly in Authorization; no cookie authentication is accepted.
        http.csrf { it.disable() }.cors { it.disable() }
            .sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
            .formLogin { it.disable() }.httpBasic { it.disable() }.logout { it.disable() }
            .authorizeHttpRequests {
                it.requestMatchers(org.springframework.http.HttpMethod.GET, "/api/issues", "/api/issues/**", "/media/**", "/actuator/health").permitAll()
                    .requestMatchers(org.springframework.http.HttpMethod.POST, "/api/auth/login").permitAll()
                    .requestMatchers("/api/admin/**").hasRole("ADMIN")
                    .anyRequest().denyAll()
            }.exceptionHandling {
                it.authenticationEntryPoint { _, res, _ -> res.status = 401; res.contentType = "application/json;charset=UTF-8"; res.writer.write("{\"message\":\"관리자 로그인이 필요해요.\"}") }
                it.accessDeniedHandler { _, res, _ -> res.status = 403; res.contentType = "application/json;charset=UTF-8"; res.writer.write("{\"message\":\"접근 권한이 없어요.\"}") }
            }.addFilterBefore(tokenFilter, UsernamePasswordAuthenticationFilter::class.java)
        return http.build()
    }
}

data class LoginInput(@field:NotBlank @field:Size(max = 200) val password: String)
@RestController
class AuthController(private val sessions: AdminSessions) {
    @PostMapping("/api/auth/login")
    fun login(@Valid @RequestBody input: LoginInput, request: HttpServletRequest): Map<String, String> = mapOf("token" to sessions.login(input.password, request.remoteAddr))
    @PostMapping("/api/admin/logout")
    fun logout(request: HttpServletRequest): ResponseEntity<Void> { sessions.logout(request.getHeader("Authorization").removePrefix("Bearer ")); return ResponseEntity.noContent().build() }
}
