package com.velotv.player

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.android.billingclient.api.*
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class VeloActivationPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(
            VeloDeviceProof(context),
            VeloProviderSecrets(context),
            VeloPlayBilling(context),
        )

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}

private fun digest(value: String): String =
    MessageDigest.getInstance("SHA-256")
        .digest(value.toByteArray(Charsets.UTF_8))
        .joinToString("") { "%02x".format(it.toInt() and 255) }

class VeloDeviceProof(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

    override fun getName() = "VeloDeviceProof"

    private fun entry(scope: String): KeyStore.PrivateKeyEntry {
        val alias = "velotv-device-proof-v1-" + digest(scope)
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

        (store.getEntry(alias, null) as? KeyStore.PrivateKeyEntry)?.let {
            return it
        }

        val generator =
            KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore")

        generator.initialize(
            KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
                .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_SHA256)
                .build(),
        )

        generator.generateKeyPair()
        return store.getEntry(alias, null) as KeyStore.PrivateKeyEntry
    }

    @ReactMethod
    fun publicKey(scope: String, promise: Promise) {
        try {
            promise.resolve(
                Base64.encodeToString(
                    entry(scope).certificate.publicKey.encoded,
                    Base64.NO_WRAP,
                ),
            )
        } catch (_: Exception) {
            promise.reject("DEVICE_KEY", "Could not read the device key.")
        }
    }

    @ReactMethod
    fun sign(scope: String, message: String, promise: Promise) {
        try {
            val signer = Signature.getInstance("SHA256withECDSA")
            signer.initSign(entry(scope).privateKey)
            signer.update(message.toByteArray(Charsets.UTF_8))
            promise.resolve(Base64.encodeToString(signer.sign(), Base64.NO_WRAP))
        } catch (_: Exception) {
            promise.reject("DEVICE_KEY", "Could not sign the device challenge.")
        }
    }
}

class VeloProviderSecrets(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

    override fun getName() = "VeloProviderSecrets"

    private val alias = "velotv-provider-password-v1"
    private val prefs = context.getSharedPreferences(alias, 0)

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }

        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
            .run {
                init(
                    KeyGenParameterSpec.Builder(
                        alias,
                        KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                    )
                        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .build(),
                )
                generateKey()
            }
    }

    @ReactMethod
    fun read(scope: String, promise: Promise) {
        val name = digest(scope)

        try {
            val data = prefs.getString(name, null)?.split(":")

            if (data == null) {
                promise.resolve(null)
                return
            }

            val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply {
                init(
                    Cipher.DECRYPT_MODE,
                    key(),
                    GCMParameterSpec(128, Base64.decode(data[0], Base64.NO_WRAP)),
                )
                updateAAD(scope.toByteArray(Charsets.UTF_8))
            }

            promise.resolve(
                String(
                    cipher.doFinal(Base64.decode(data[1], Base64.NO_WRAP)),
                    Charsets.UTF_8,
                ),
            )
        } catch (_: Exception) {
            prefs.edit().remove(name).apply()
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun remove(scope: String, promise: Promise) {
        prefs.edit().remove(digest(scope)).apply()
        promise.resolve(null)
    }
}

class VeloPlayBilling(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

    override fun getName() = "VeloPlayBilling"

    private var checkout: Promise? = null
    private val waiting = mutableListOf<Pair<Promise, () -> Unit>>()
    private var connecting = false

    private val client = BillingClient.newBuilder(context)
        .enablePendingPurchases(
            PendingPurchasesParams.newBuilder()
                .enableOneTimeProducts()
                .build(),
        )
        .enableAutoServiceReconnection()
        .setListener { result, purchases ->
            val promise = checkout
            checkout = null

            if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                promise?.resolve(tokens(purchases.orEmpty()))
            } else {
                promise?.reject(
                    "PLAY_BILLING",
                    result.debugMessage.ifBlank {
                        "Google Play checkout did not finish."
                    },
                )
            }
        }
        .build()

    private fun tokens(purchases: List<Purchase>): WritableArray =
        Arguments.createArray().apply {
            purchases
                .filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }
                .forEach { pushString(it.purchaseToken) }
        }

    private fun connected(promise: Promise, action: () -> Unit) {
        if (client.isReady) {
            action()
            return
        }

        waiting.add(promise to action)

        if (connecting) return

        connecting = true
        client.startConnection(
            object : BillingClientStateListener {
                override fun onBillingSetupFinished(result: BillingResult) {
                    connecting = false
                    val requests = waiting.toList()
                    waiting.clear()

                    requests.forEach { (reply, run) ->
                        if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                            run()
                        } else {
                            reply.reject(
                                "PLAY_UNAVAILABLE",
                                "Google Play Billing is unavailable on this device.",
                            )
                        }
                    }
                }

                override fun onBillingServiceDisconnected() {
                    connecting = false
                    val requests = waiting.toList()
                    waiting.clear()

                    requests.forEach { (reply, _) ->
                        reply.reject(
                            "PLAY_UNAVAILABLE",
                            "Google Play disconnected.",
                        )
                    }
                }
            },
        )
    }

    @ReactMethod
    fun ownedTokens(productId: String, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            connected(promise) {
                val params = QueryPurchasesParams.newBuilder()
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build()

                client.queryPurchasesAsync(params) { result, purchases ->
                    if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                        promise.resolve(
                            tokens(purchases.filter { productId in it.products }),
                        )
                    } else {
                        promise.reject(
                            "PLAY_BILLING",
                            "Could not read Google Play purchases.",
                        )
                    }
                }
            }
        }
    }

    @ReactMethod
    fun buy(
        productId: String,
        basePlanId: String,
        androidId: String,
        promise: Promise,
    ) {
        UiThreadUtil.runOnUiThread {
            connected(promise) {
                if (checkout != null) {
                    promise.reject("PLAY_BUSY", "A checkout is already open.")
                } else {
                    checkout = promise

                    val product = QueryProductDetailsParams.Product.newBuilder()
                        .setProductId(productId)
                        .setProductType(BillingClient.ProductType.SUBS)
                        .build()

                    val query = QueryProductDetailsParams.newBuilder()
                        .setProductList(listOf(product))
                        .build()

                    client.queryProductDetailsAsync(query) { result, details ->
                        val item = details.productDetailsList.firstOrNull()
                        val offer = item?.subscriptionOfferDetails?.firstOrNull {
                            it.basePlanId == basePlanId && it.offerId == null
                        }

                        UiThreadUtil.runOnUiThread {
                            val activity = currentActivity

                            if (
                                result.responseCode != BillingClient.BillingResponseCode.OK ||
                                item == null ||
                                offer == null ||
                                activity == null
                            ) {
                                checkout = null
                                promise.reject(
                                    "PLAY_PRODUCT",
                                    "The monthly plan is unavailable for this Google Play account.",
                                )
                            } else {
                                val productParams =
                                    BillingFlowParams.ProductDetailsParams.newBuilder()
                                        .setProductDetails(item)
                                        .setOfferToken(offer.offerToken)
                                        .build()

                                val flow = BillingFlowParams.newBuilder()
                                    .setProductDetailsParamsList(listOf(productParams))
                                    .setObfuscatedAccountId(
                                        digest("velotv-device:$androidId"),
                                    )
                                    .build()

                                val launch = client.launchBillingFlow(activity, flow)

                                if (
                                    launch.responseCode !=
                                    BillingClient.BillingResponseCode.OK
                                ) {
                                    checkout = null
                                    promise.reject(
                                        "PLAY_BILLING",
                                        launch.debugMessage,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    override fun invalidate() {
        UiThreadUtil.runOnUiThread {
            client.endConnection()

            checkout?.reject(
                "PLAY_UNAVAILABLE",
                "The billing session closed.",
            )
            checkout = null

            waiting.forEach { (reply, _) ->
                reply.reject(
                    "PLAY_UNAVAILABLE",
                    "The billing session closed.",
                )
            }
            waiting.clear()
        }

        super.invalidate()
    }
}