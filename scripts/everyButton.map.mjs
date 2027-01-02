// What each way to change something in the admin is to the Assistant. everyButton.test.ts fails when one is in none of
// these, or a line is about one that is gone. A new one: put it under the ability that does the same thing (give the
// Assistant one if there is none), or under OWN with the reason, or under NOT_YET. Never under LOOKS when it saves,
// sends, buys or deletes.

const names = (s) => s.trim().split(/\s*\n\s*/);

/** Only asks, reads or checks, or carries the calls named on their own lines below. */
export const LOOKS = names(`
  admin/studio/photoEdit › fetchLibraryPicture
  admin/aiWriter › askAi
  admin/api › getSettings
  admin/api › linkPageCounts
  admin/api › getShippoConfig
  admin/api › getCanadaPostLabelRates
  admin/api › fulfillmentAction
  admin/api › manageReturn
  admin/api › giftCardAdmin
  admin/backupCalls › callServer
  admin/backupCalls › fetchBackupText
  admin/monthReportCall › fetchMonthReport
  admin/MerchantFeedDialog › MerchantFeedDialog
  admin/aiWriter › checkClaude
  admin/assistant/assistantApi › server
  admin/auditLog › record
  admin/dailyTrafficCache › dailyTrafficBetween
  admin/googleAnalytics › call
  admin/inventoryLinkApi › call
  admin/notificationApi › emailFunction
  admin/themeStore › openFirestore
  inventory link › catalog
  inventory link › check
  inventory link › checkDetails
  inventory link › preview
  inventory link › status
  lib/reviews › contactsFor
  server › backups download
  server › backups list
  server › bigQueryJourneys report
  server › bigQueryJourneys status
  server › emailQueue
  server › ga4Report report
  server › ga4Report status
  server › searchConsole inspect
  server › searchConsole report
  server › searchConsole status
  server › searchConsole visits
`);

/** The Assistant does it too, by the ability of this name (ACTION_NAMES in functions/assistantActions.js). */
export const BY = {
  "product.update": names(`
    admin/api › updateBook
    admin/inventoryApi › adjustStock
    admin/inventoryApi › setCost
    admin/api › assignProductsToShippingProfile
  `),
  "product.draft": names(`
    admin/api › createBook
  `),
  "collection.books": names(`
    admin/api › updateCategoryBooks
  `),
  "collection.make": names(`
    admin/api › addShopCategory
  `),
  "reviews.update": names(`
    lib/reviews › setFeatured
    lib/reviews › setReply
    lib/reviews › setStatus
  `),
  "discount.create": names(`
    admin/api › saveDiscount
  `),
  "discount.update": names(`
    admin/api › updateDiscount
  `),
  "customer.note": names(`
    admin/api › saveCustomerNote
  `),
  "order.note": names(`
    admin/api › addOrderNote
  `),
  "order.address": names(`
    admin/api › correctOrderAddress
  `),
  "order.tracking": names(`
    order › edit_tracking
  `),
  "order.work": names(`
    admin/api › archiveOrders
    order › hold
    order › pack
    order › release
    order › release_preorder
    order › review
  `),
  "order.refund": names(`
    admin/api › refundOrder
    return › refund
  `),
  "order.step": names(`
    admin/api › recheckStripePayment
    admin/api › updateOrder
    order › clear_app_label
    admin/api › buyCanadaPostLabel
    admin/api › cancelUnpaidOrder
    admin/api › clearLabelPurchaseLock
    admin/api › deleteOrders
    admin/api › markOrderPaid
    admin/api › resolvePaymentMismatch
    admin/api › restockRefundedOrder
    admin/api › voidLabel
    order › delivery_status
    order › dispatch
    order › local_transition
    order › resend_confirmation_email
    order › resend_shipping_email
    return › approved
    return › close
    return › closed
    return › inspected
    return › received
    return › rejected
  `),
  "message.answer": names(`
    admin/messageApi › replyToMessage
  `),
  "message.delete": names(`
    admin/messageApi › deleteMessage
    admin/assistant/presses › deleteMessage
  `),
  "message.mark": names(`
    admin/messageApi › setMessageStatus
    admin/assistant/presses › markMessage
  `),
  "design.step": names(`
    admin/api › addThemeSchedule
    admin/api › cancelThemeSchedule
    admin/api › changeThemeSchedule
    admin/api › createPreviewLink
    admin/api › deleteThemeVersion
    admin/api › endCampaignNow
    admin/api › revokePreviewLink
    admin/api › saveThemeCheckpoint
    admin/api › updateThemeVersion
    admin/themeStore › saveThemes
  `),
  "link.step": names(`
    inventory link › acceptMatches
    inventory link › apply
    inventory link › applyDetail
    inventory link › ignoreAppBooks
    inventory link › ignoreMatches
    inventory link › keepDetail
    inventory link › linkNewBook
    inventory link › saveLinks
    inventory link › setOptions
    inventory link › startSales
    inventory link › syncNow
    inventory link › unignoreAppBooks
  `),
  "shop.step": names(`
    admin/healthCheck › checkNow
    admin/api › clearClientErrors
    admin/api › closePrivacyRequest
    admin/api › createShippingProfile
    admin/api › deleteTestOrders
    admin/api › duplicateBook
    admin/api › saveBookFields
    admin/api › saveParcelPresets
    admin/api › setShippoDynamicRates
    admin/overview/overviewBoardStore › writeRemoteBoards
    admin/overview/overviewNotesStore › writeNotes
    admin/seo/seoChangesStore › noteWords
    lib/reviews › remove
    server › backupNow
    server › backups restoreBatch
    server › backups restoreFinish
    server › backups restoreStart
    server › healthCheck
    server › resetTraffic
    server › searchConsole submit
    server › weeklySummaryNow
  `),
  "shop.file": names(`
    admin/api › uploadFile
    admin/api › uploadStoragePath
    admin/bookVideoUpload › uploadWithProgress
    admin/mediaApi › save
  `),
  // approve, decline, pause, resume, terms and add (functions/trade.js › tradeAdminSteps)
  "trade.step": names(`
    admin/api › tradeAdmin
  `),
  giftcard: names(`
    gift card › adjust
    gift card › issue
    gift card › resend
    gift card › setEnabled
    gift card › setExpiry
  `),
  "shop.publish": names(`
    admin/api › saveThemeVersion
    admin/api › deleteBook
    admin/api › deleteDiscount
    admin/api › deletePage
    admin/api › deleteShippingProfile
    admin/mediaApi › remove
    admin/mediaApi › removeFiles
    admin/themeStore › write
  `),
  "person.data": names(`
    admin/api › privacyAction
  `),
  "email.waiting": names(`
    server › cancelEmail
    server › retryEmail
  `),
  "page.draft": names(`
    admin/api › createPage
    admin/api › updatePage
  `),
  "site.set": names(`
    admin/api › saveNotificationSettings
    admin/api › setUnderConstruction
    admin/api › updateSettings
    admin/inventoryApi › setLowStockThreshold
    admin/themeStore › fieldUpdate
  `),
  "site.setup": names(`
    admin/api › saveBookOrder
    admin/api › saveRedirects
    admin/api › updateLocalFulfillment
    admin/api › updateShippingProfile
    admin/api › updateShopCategories
  `),
};

/** Always the owner's own, as agreed on 23 December 2026: passwords and keys, who can sign in, connecting accounts. */
export const OWN = {
  "Signing in and out": names(`
    admin/api › login
    admin/api › logout
  `),
  "Keys and connected accounts": names(`
    admin/AddressFinderCard › save
    admin/AddressFinderCard › verify
    admin/aiSettings › saveAiSettings
    admin/GmailSendingCard › save
    admin/api › markKeysMigrated
    admin/api › registerStripePaymentDomain
    admin/api › removePaypalSecret
    admin/api › removeResendKey
    admin/api › removeStripeSecretKey
    admin/api › saveShippoConfig
    admin/api › stripeWebhookHealth
    admin/api › verifyStripeKeys
    admin/api › writePrivateKeys
    admin/clarityAdmin › save
    admin/googleAnalytics › save
    admin/googleAnalytics › saveBigQueryDataset
    admin/googleAnalytics › saveSearchConsoleSite
    server › verifyGmail
  `),
};

/** The Assistant can't do these yet. Each one that can't be undone needs a named button of its own (assistantPress.js). */
export const NOT_YET = {
  // Planning a launch, early buying, putting a book on sale from its launch, and the one reminder (functions/launches.js).
  Launches: names(`
    admin/launches/launchesApi › ask
  `),
  // Undone by saving again; the page has its own screen with a preview.
  "Promote › Link page": names(`
    admin/api › saveLinkPage
  `),
  // Making, naming and deleting a link for a post; its visits and orders never depend on the saved list.
  "Visitors › Links": names(`
    admin/overview/visitorGoalsStore › saveGoals
    admin/overview/visitorLinksStore › changeLinks
  `),
};

/** Written, but on no screen today, or run by the app itself: nothing to teach until a button uses it. */
export const UNUSED = names(`
  admin/api › addOrderEvent
  admin/api › addPhotos
  admin/api › createAuthor
  admin/api › createOrder
  admin/api › createShippingLabel
  admin/api › createShippoOrder
  admin/api › migrateShippingProfiles
  admin/api › seedAnalyticsData
  admin/api › syncPreorderOrders
  admin/api › validateDiscount
  lib/reviews › create
`);
