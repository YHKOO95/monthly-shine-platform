package org.onnuri.shine

import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException
import org.springframework.web.multipart.MaxUploadSizeExceededException
import org.springframework.web.server.ResponseStatusException

@RestControllerAdvice
class Errors {
    private val logger = LoggerFactory.getLogger(javaClass)
    @ExceptionHandler(ResponseStatusException::class)
    fun status(e: ResponseStatusException): ResponseEntity<Map<String, String>> = ResponseEntity.status(e.statusCode).body(mapOf("message" to (e.reason ?: "요청을 처리할 수 없어요.")))
    @ExceptionHandler(MethodArgumentNotValidException::class, HttpMessageNotReadableException::class, MethodArgumentTypeMismatchException::class)
    fun invalid(e: Exception): ResponseEntity<Map<String, String>> = ResponseEntity.badRequest().body(mapOf("message" to "입력 내용을 확인해 주세요. 제목·발행일·이미지 설명·링크 형식이 올바른지 확인해 주세요."))
    @ExceptionHandler(MaxUploadSizeExceededException::class)
    fun tooLarge(): ResponseEntity<Map<String, String>> = ResponseEntity.status(413).body(mapOf("message" to "이미지는 파일당 15MB 이하로 올려 주세요."))
    @ExceptionHandler(Exception::class)
    fun unexpected(e: Exception): ResponseEntity<Map<String, String>> {
        logger.error("Request failed", e)
        return ResponseEntity.internalServerError().body(mapOf("message" to "서버에서 요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요."))
    }
}
