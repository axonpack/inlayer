package dev.axonpack.inlayer

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** Where `inlayer build` writes the contract's method names, inside `inlayer-www`. */
internal const val CONTRACT_PATH = "_inlayer/contract.json"

/**
 * Compares the handler names with the `native` list in `_inlayer/contract.json` and returns one
 * warning per missing or extra name. Debug builds log them (`spec/RPC.md`, "Contract file").
 */
internal fun contractWarnings(
    contractJson: String,
    handlers: Set<String>,
): List<String> {
    val expected =
        Json
            .parseToJsonElement(contractJson)
            .jsonObject["native"]
            ?.jsonArray
            ?.map { it.jsonPrimitive.content }
            ?.toSet()
            .orEmpty()
    return (expected - handlers).map { "inlayer: no handler for \"$it\", which the contract lists" } +
        (handlers - expected).map { "inlayer: handler \"$it\" isn't in the contract" }
}
