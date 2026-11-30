package org.onnuri.shine

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication

@SpringBootApplication
class MonthlyShineApplication

fun main(args: Array<String>) {
	runApplication<MonthlyShineApplication>(*args)
}
