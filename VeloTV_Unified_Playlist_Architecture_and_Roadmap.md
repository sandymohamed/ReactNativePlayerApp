# VeloTV --- الخطة المعمارية والتنفيذية المعتمدة

**الإصدار:** 1.0\
**تاريخ التوثيق:** 10 نوفمبر 2026\
**الغرض من الملف:** مرجع أساسي للمشروع يُعاد إرساله إلى ChatGPT عند
استكمال العمل، حتى تظل القرارات الأصلية ثابتة ولا يحدث انحراف في التصميم
أو التنفيذ.

------------------------------------------------------------------------

## 1. الهدف العام

تطوير VeloTV ليكون تطبيق IPTV موحدًا يدعم أكثر من مصدر للـ Playlists، مع
تجربة استخدام واحدة، وتخزين محلي للبيانات، ونظام صلاحيات ودفع يميز بين:

1.  المستخدم الذي يحصل على تفعيل من موزع (Provider).
2.  المستخدم الذي يستخدم التطبيق بشكل مستقل ويضيف Playlist بنفسه
    (Standalone).

**القرار الأساسي:** كل أنواع الـ Playlists تظهر وتُدار من مكان واحد.
الفصل بين Provider وXtream وM3U يكون داخل طبقة الكود ومصدر البيانات،
وليس في تجربة المستخدم أو في شاشات منفصلة.

لا نريد إنشاء تطبيق جديد داخل التطبيق الحالي، ولا إعادة كتابة المشروع
بالكامل. نريد تطوير البنية الحالية تدريجيًا مع الحفاظ على Provider flow
والميزات والشاشات الموجودة.

------------------------------------------------------------------------

## 2. القرارات المعتمدة --- لا تغيّرها دون موافقة المستخدم

### 2.1 نظام Playlists موحد

-   توجد صفحة واحدة لإدارة كل الـ Playlists.
-   تظهر فيها:
    -   Playlists القادمة من Provider API.
    -   Playlists التي يضيفها المستخدم يدويًا بنوع Xtream.
    -   Playlists التي يضيفها المستخدم يدويًا بنوع M3U.
-   يستطيع المستخدم اختيار أي Playlist والتبديل بينها من نفس المكان.
-   لا نعرض للمستخدم مسارين منفصلين باسم Provider Mode وStandalone Mode.
-   يمكن إظهار Badge أو وصف يوضح مصدر كل Playlist، مثل Provider أو
    Xtream أو M3U.
-   إضافة Playlist جديدة وتفعيلها تكونان عمليتين متصلتين: بعد نجاح
    الاختبار والحفظ، تُفعّل Playlist الجديدة تلقائيًا لأنها غالبًا ما أُضيفت
    لاستخدامها فورًا.

### 2.2 استعادة آخر جلسة

-   عند تشغيل التطبيق، إذا كان هناك آخر مصدر/Playlist نشط وصالح
    للاستعادة، يرجع التطبيق إليه تلقائيًا.
-   لا نطلب من المستخدم اختيار Playlist في كل مرة يفتح فيها التطبيق.
-   نستخدم الكاش لعرض آخر بيانات محفوظة بسرعة، بدل بدء كل شيء من الصفر.
-   عند توفر الإنترنت، يمكن تحديث البيانات في الخلفية أو بعد عرض الكاش
    وفق سياسة التحديث التي سنحددها أثناء التنفيذ.
-   إذا انقطع الإنترنت، لا نمسح الكاش بسبب فشل الاتصال؛ نعرض آخر بيانات
    محفوظة متى كانت متاحة.
-   يجب حفظ آخر Playlist نشطة، ويمكن لاحقًا حفظ آخر قسم
    (Live/Movies/Series) أو آخر موضع مشاهدة كتحسين مستقل.
-   لا نشغّل الفيديو تلقائيًا عند فتح التطبيق إلا إذا تم اعتماد ذلك لاحقًا.

### 2.3 نظام الدفع والصلاحيات

هناك نوعان من طرق منح حق استخدام VeloTV:

**أ. Provider Activation** - إذا كان الجهاز مفعّلًا وصالحًا لدى الموزع،
يحصل المستخدم على استخدام VeloTV بالكامل مجانًا. - الإعفاء يشمل كل أنواع
الـ Playlists، بما فيها Playlists شخصية يضيفها المستخدم يدويًا بجانب
Playlist الموزع. - صلاحية Provider واحدة تمنح App-level access، وليست
مجرد صلاحية لتشغيل Playlist واحدة.

**ب. Google Play Subscription** - إذا لم يكن لدى المستخدم Provider
Activation صالح، يحتاج إلى اشتراك Google Play نشط. - بعد الاشتراك،
يستطيع استخدام كل أنواع الـ Playlists: Provider إن توفرت، وXtream،
وM3U. - لا نفرض اشتراكًا منفصلًا على كل Playlist. - إذا كان لدى المستخدم
Provider صالح واشتراك Google Play معًا، يكون الوصول مسموحًا. انتهاء أحدهما
لا يمنع الوصول ما دام الآخر ما زال صالحًا.

**قاعدة احتساب الصلاحية:**

`Access Granted = Valid Provider Activation OR Valid Google Play Subscription`

إذا لم يتحقق أي منهما، ينتقل المستخدم إلى شاشة الاشتراك/الدفع.

**مهم:** حالة الصلاحية ليست هي مصدر بيانات القنوات. Access Manager يقرر
هل يحق للمستخدم استخدام التطبيق، بينما Playlist Data Manager يقرر من أين
وكيف تُحمّل بيانات القنوات.

### 2.4 هوية الجهاز: MAC الآن، وDevice ID مستقبلًا

-   في المرحلة الحالية، يستمر التعامل مع MAC بالطريقة المتوافقة مع نظام
    Provider الحالي.
-   يجب عدم بناء النظام الجديد بطريقة تجعل MAC هوية غير قابلة للاستبدال
    أو الاعتماد عليه في كل أجزاء التطبيق.
-   عند إنشاء Backend جديد مستقبلًا، نضيف طريقة هوية/دخول بديلة باستخدام
    Device ID، على غرار طرق الدخول باسم مستخدم أو بريد إلكتروني في
    التطبيقات الأخرى.
-   الهدف أن يستطيع المستخدم استعادة الوصول أو ربط جهازه باستخدام Device
    ID إذا تعذّر MAC أو تغيّر أو ظهرت مشكلة فيه.
-   هذا تطوير مستقبلي مرتبط بالـ Backend الجديد، وليس مطلوبًا تنفيذه
    الآن.
-   يجب أن تكون طبقة الهوية قابلة للتوسعة، وألا نخلط MAC مع Playlist ID
    أو User ID أو Subscription ID.

### 2.5 الحفاظ على الموجود

-   الحفاظ على Provider API والـ flow الحالي قدر الإمكان.
-   الحفاظ على الشاشات والميزات الحالية وعدم حذف أي ميزة دون موافقة.
-   الحفاظ على تصميم التطبيق الحالي وTheme المركزي.
-   لا تضف تعريفات ألوان محلية مثل `COLORS` في ملفات جديدة؛ استخدم Theme
    المركزي. إذا كانت أسماء الألوان أو طريقة استيراده غير معروفة، اطلب
    ملف Theme الفعلي بدل التخمين.
-   مراعاة Android TV والريموت وسرعة التنقل بالـ D-pad.
-   تجنب إضافة `onFocus` و`onBlur` بلا ضرورة؛ سبق أن أثّرا سلبًا على سرعة
    التنقل.
-   لا تفترض أسماء دوال أو حقول أو بنية ملفات غير مؤكدة. راجع الملفات
    الفعلية قبل كتابة كود يعتمد عليها.
-   عند تعديل ملف، قدّم الملف كاملًا إذا طلب المستخدم ذلك، وحافظ على كل
    الوظائف الموجودة.
-   لا تدّعِ أن التعديلات طُبقت على جهاز المستخدم أو ملفاته؛ الأكواد
    المقدمة في المحادثة مقترحات إلى أن يطبقها المستخدم.

------------------------------------------------------------------------

## 3. تجربة المستخدم والصفحات

### 3.1 Home / Unified Playlist Manager

هذه هي نقطة الدخول الموحدة، وليست هناك شاشة مستقلة لـ Provider Mode
وأخرى لـ Standalone Mode.

تحتوي الصفحة على:

1.  Welcome / VeloTV branding.
2.  Add Playlist.
3.  Device Information.
4.  My Playlists --- قائمة موحدة تجمع Provider وXtream وM3U.
5.  حالة الوصول/الاشتراك عند الحاجة، دون إزعاج المستخدم الذي لديه
    Provider صالح أو اشتراك نشط.

تصور مبسط:

``` text
VeloTV
Welcome

[ Add Playlist ]
[ Device Information ]

My Playlists
--------------------------------
Sports IPTV             [Active]
Provider                [Provider]
--------------------------------
Personal IPTV           [Saved]
Xtream                  [Standalone]
--------------------------------
Free Channels           [Saved]
M3U                     [Standalone]
--------------------------------

[ Subscription / Access Status ]
```

التفاصيل النهائية للتصميم تُبنى على الواجهات الحالية وTheme المشروع، ولا
يُعتبر الرسم أعلاه تصميم UI نهائيًا.

### 3.2 Add Playlist

-   يدعم Xtream Codes وM3U.
-   يحتفظ بصفحات Add/Edit الحالية وسلوك اختبار الاتصال.
-   بعد نجاح الاتصال والحفظ، تُفعّل Playlist الجديدة تلقائيًا.
-   بعد الحفظ، يعود المستخدم إلى قائمة Playlists أو إلى Main حسب تدفق
    التنقل الذي نعتمده أثناء الدمج، مع بقاء Playlist الجديدة Active.
-   يجب منع الحفظ أثناء اختبار الاتصال أو التحميل، مثل التحقق من
    `loading || testingConnection` إذا كانت هذه الحالات موجودة في الملف
    الفعلي.
-   لا نغيّر تصميم الصفحة دون حاجة.

### 3.3 Device Information / Provider Activation

-   تعرض معلومات الجهاز، ومنها MAC وحالة التفعيل ومعلومات Provider
    المتاحة.
-   تستخدم مسار تسجيل الدخول/التحقق الحالي لدى Provider.
-   عند نجاح التفعيل، تُضاف كل Provider Playlists التي يرجعها النظام إلى
    القائمة الموحدة.
-   تحديث Provider يجب ألا يحذف أو يغيّر Playlists Standalone.
-   إذا انتهى Provider Activation، يُعاد تقييم Access. إن كان Google Play
    Subscription نشطًا يظل المستخدم قادرًا على الاستخدام.

### 3.4 Unified Playlist Manager

-   تعرض جميع Playlists في مكان واحد.
-   توضح مصدر كل Playlist: Provider / Xtream / M3U.
-   تميز Playlist النشطة بوضوح.
-   تدعم Select / Add / Edit / Delete.
-   اختيار Playlist يحدّث الحالة العامة للتطبيق ويحمّل بيانات المصدر
    المناسب، وليس فقط تغيير `activePlaylistId` في AsyncStorage.
-   يجب منع ظهور أكثر من Playlist على أنها Active بسبب تعارض
    `activePlaylistId` مع قيمة `isActive` قديمة داخل عناصر القائمة.
-   حذف Playlist Standalone يمسح نشاطها المحلي المرتبط بها وفق الوظيفة
    الحالية، مع عدم المساس ببيانات Provider.
-   لا نسمح بحذف Provider Playlist من التخزين المحلي بالطريقة نفسها التي
    نحذف بها Playlist أضافها المستخدم؛ حذفها أو اختفاؤها يتبع Provider
    API وقواعده.

### 3.5 Main Screen

-   نفضّل استخدام Main Screen واحدة ونفس تجربة Live / Movies / Series /
    Search / Favorites / Recent / Settings.
-   مصدر البيانات يُحدد من الـ Playlist النشطة.
-   لا نريد نسخ Main Screen كاملة إلى نسختين إلا إذا أثبتت قيود فعلية أن
    ذلك ضروري.
-   يجب الحفاظ على سلوك Player الحالي وEmbedded/Fullscreen وList/Grid
    والريموت.
-   يجب مراعاة أن M3U قد لا يقدم بيانات Series/Episodes المنظمة المتاحة
    في Xtream؛ لا نفترض وجود Metadata غير موجودة.

------------------------------------------------------------------------

## 4. المعمارية التقنية

### 4.1 Unified Playlist Model

نحتفظ بالـ Models الحالية، ونضيف طبقة تمثيل موحدة للقائمة فقط. مثال
مبدئي:

``` ts
type PlaylistSource = 'provider' | 'xtream' | 'm3u';

interface UnifiedPlaylist {
  id: string;                 // Namespaced unique ID
  name: string;
  source: PlaylistSource;
  isActive: boolean;

  providerPlaylistId?: number;
  standalonePlaylistId?: string;
}
```

هذا نموذج تصوري وليس كودًا نهائيًا. يجب مراجعة `model.ts` والـ Provider
response قبل تثبيت الحقول.

من الأفضل أن تكون IDs ذات namespace لمنع التصادم، مثل: -
`provider:<id>` - `standalone:<id>`

ولا نغيّر ID الأصلي الذي تحتاجه خدمات المصدر.

### 4.2 فصل مصدر البيانات عن الواجهة

نضيف طبقة تنسيق مثل `playlistDataManager.ts` (اسم مقترح) تستقبل Playlist
المختارة وتوجّه الطلب إلى المصدر الصحيح:

``` text
Selected Unified Playlist
          |
          v
Playlist Data Manager
          |
     +----+----+
     |    |    |
 Provider Xtream M3U
     |    |    |
     +----+----+
          |
          v
 Normalized Catalog
          |
          v
 Same Main / Content Screens
```

-   Provider: يعيد استخدام منطق Provider الحالي.
-   Xtream: يستخدم `xtreamService.ts`.
-   M3U: يستخدم `m3uService.ts`.
-   النتيجة تكون Catalog موحدًا قدر الإمكان، مع الاحتفاظ بالحقول الخاصة
    بالمصدر عند الحاجة.
-   لا نجبر جميع المصادر على توفير بيانات لا تدعمها.

### 4.3 GlobalContext

`GlobalContext.tsx` الحالي Provider-oriented ويحتوي على بيانات Provider
مثل: - `profile` - `catLive`, `listLive` - `catVod`, `listVod` -
`catSerie`, `listSerie` - Provider favorites/recent - `isAppReady`,
`hasCachedData`

يجب توسيعه بحذر لإدارة: - `appMode` أو مصدر Playlist الحالي. -
`activeUnifiedPlaylist`. - حالة الكتالوج النشط. - Access state. -
readiness / restore state.

لكن لا نضيف Standalone إلى `saveMainData` أو نخلط كاش Provider مع
Standalone. ولا نعيد تسمية أو حذف Context APIs القديمة قبل مراجعة كل
الشاشات التي تستخدمها.

قد يكون الأنسب أن يحتفظ Context بحالة Playlist النشطة والكتالوج الحالي،
بينما تتولى services وstorage حفظ البيانات لكل Playlist على حدة. القرار
النهائي بعد فحص GlobalContext وMainScreen الحاليين.

### 4.4 التخزين والكاش

الموجود بالفعل:

**`utils/standaloneStorage.ts`** - `getStandalonePlaylists` -
`saveStandalonePlaylists` - `addStandalonePlaylist` -
`updateStandalonePlaylist` - `deleteStandalonePlaylist` -
`setActiveStandalonePlaylist` - `getActiveStandalonePlaylistId` -
`getActiveStandalonePlaylist` - `clearActiveStandalonePlaylist`

مفاتيح التخزين الحالية: - `@velotv/standalone_playlists_v1` -
`@velotv/standalone_active_playlist_v1`

**`utils/standaloneActivityStorage.ts`** - Favorites وRecent لكل
Playlist. - `getStandaloneActivity` - `saveStandaloneActivity` -
`isStandaloneFavorite` - `toggleStandaloneFavorite` -
`addStandaloneRecent` - `removeStandaloneFavorite` -
`removeStandaloneRecent` - `clearStandalonePlaylistActivity`

مفتاح النشاط: - `@velotv/standalone_activity_v1:{playlistId}`

**Provider storage** - يبقى منفصلًا في `utils/storage`، بما فيه
`saveMainData` و`saveSelectedProfile` وما يرتبط بهما. - لا نخزن بيانات
Standalone داخله.

**Cache الكتالوج** - نراجع الكاش الموجود أولًا قبل إنشاء
`playlistCache.ts`. - المطلوب أن يكون كاش الكتالوج معزولًا حسب مصدر
وPlaylist ID، حتى لا تظهر بيانات Playlist A عند اختيار Playlist B. - لا
نمسح الكاش عند فشل الشبكة. - نحدد سياسة TTL/refresh لاحقًا بناءً على
الخدمات الحالية وحجم البيانات. - نحتاج التعامل مع بيانات M3U الكبيرة
بحذر؛ لا نحمّل أو ننسخ بيانات ضخمة بلا داعٍ.

### 4.5 Access Manager والدفع

نضيف مسؤولية مستقلة مثل `accessManager` أو `accessService`، ولا نضع منطق
الدفع داخل `xtreamService` أو `m3uService`.

قاعدة الوصول:

``` ts
const hasAccess =
  isProviderActivationValid ||
  isGooglePlaySubscriptionActive;
```

مصادر الحقيقة: - Provider validity: استجابة نظام Provider الحالي. -
Google Play subscription: حالة شراء موثوقة تم التحقق منها، ويفضل عبر
Backend آمن مع Google Play Developer API / Real-time Developer
Notifications عند بناء منظومة الدفع.

لا نعتبر AsyncStorage مصدر الحقيقة الوحيد للاشتراك. يمكن استخدامه لتخزين
آخر حالة معروفة لتجربة أفضل، لكن لا يُمنح وصول دائم بناءً عليه وحده.

سلوك التطبيق: 1. يستعيد آخر حالة معروفة. 2. يتحقق من Provider وGoogle
Play حسب آليات التحقق المتاحة. 3. إذا كان Provider صالحًا أو الاشتراك
ساريًا، يسمح بالدخول. 4. إذا لم يتحقق أي منهما، يعرض
Subscription/Paywall. 5. إذا فشل الاتصال مؤقتًا، لا نمسح البيانات؛ نطبق
سياسة Offline/Grace آمنة ومحددة لاحقًا، ولا نسمح بتجاوز دائم للتحقق.

**Google Play Billing:** - إنشاء منتجات اشتراك (مثل شهري/سنوي) في Play
Console بعد تحديد الأسعار والأسواق. - دمج Billing في Android. - دعم
شراء، استعادة/مزامنة المشتريات، إلغاء التجديد، انتهاء الاشتراك، Grace
Period وAccount Hold حسب حالات Google. - التحقق من الشراء قبل منح
الوصول. - Backend جديد مطلوب أو مفضل للتحقق الآمن ومتابعة إشعارات
الاشتراك؛ هذا Backend لا يستضيف Playlists المستخدمين. - يجب مراجعة سياسة
Google Play Billing الحالية قبل النشر؛ لا نفترض أن كل سيناريو دفع أو
توزيع خارج Play مسموح دون مراجعة السياسة.

### 4.6 Device Identity: MAC الآن وDevice ID مستقبلًا

المرحلة الحالية: - استمرار MAC flow الموجود للتوافق مع Provider. - عدم
افتراض أن MAC هو الهوية الوحيدة للتطبيق في التصميم الجديد. - عدم ربط
Playlist ID أو Billing identity مباشرة بقيمة MAC.

المستقبل بعد بناء Backend جديد: - إضافة Device ID كطريقة بديلة للتعرف
على الجهاز/ربطه بالحساب أو اشتراك المستخدم. - تمكين المستخدم من استخدام
Device ID إذا تعذّر MAC أو تغيّر أو حدثت مشكلة فيه. - تصميم واجهات الهوية
بحيث يمكنها دعم MAC وDevice ID دون تغيير كل الشاشات. - تفاصيل إصدار
Device ID، ربطه بالحساب، النقل بين الأجهزة، والاسترداد تُصمم عند بناء
Backend الجديد. - لا ننفذ هذا الجزء الآن ولا نخترع آلية مصادقة قبل تحديد
متطلبات Backend.

------------------------------------------------------------------------

## 5. تدفق التشغيل بالتفصيل

### 5.1 أول تشغيل

1.  تحميل إعدادات التطبيق.
2.  استعادة Provider/device information المتاحة.
3.  تحميل Provider Playlists إذا كان التحقق الحالي يسمح بذلك.
4.  تحميل Standalone Playlists من AsyncStorage.
5.  دمج العناصر في Unified Playlist List.
6.  تقييم حق الوصول:
    -   Provider صالح؟ نعم → Access Granted.
    -   وإلا اشتراك Google Play صالح؟ نعم → Access Granted.
    -   وإلا → Paywall.
7.  إذا كان هناك Active Playlist محفوظة وحق الوصول صالحًا، استعدها وافتح
    Main.
8.  إذا لم توجد Playlist نشطة، افتح Home/Playlist Manager.

### 5.2 فتح التطبيق بعد ذلك

1.  استعادة آخر Playlist نشطة.
2.  عرض بياناتها من الكاش فورًا إذا كانت موجودة.
3.  تقييم/تحديث صلاحية الاستخدام.
4.  تحديث بيانات Playlist من مصدرها عند توفر الاتصال ووفق سياسة التحديث.
5.  عدم مطالبة المستخدم باختيار Playlist مرة أخرى.
6.  عند فشل الشبكة، الاحتفاظ بآخر Catalog صالح.

### 5.3 إضافة Playlist جديدة

1.  المستخدم يضغط Add Playlist.
2.  يختار Xtream أو M3U.
3.  يدخل بيانات الاتصال واسم Playlist.
4.  يضغط Test Connection.
5.  يتم التحقق وتحميل/قراءة البيانات المطلوبة.
6.  إذا نجح الاختبار، يحفظ Playlist محليًا.
7.  تفعيل Playlist الجديدة تلقائيًا.
8.  إذا كان المستخدم لا يملك Provider Activation ولا Google Play
    Subscription، يجب أن يخضع لسياسة الوصول المدفوع قبل الاستخدام
    الفعلي.
9.  تحديث Unified Playlist List وفتح Playlist الجديدة حسب تدفق التنقل
    المعتمد.

**ملاحظة:** لا ينبغي أن تكون إضافة Playlist أو اختبار اتصالها وسيلة
لتجاوز Paywall. يمكن تقرير ما إذا كان السماح بإضافة/اختبار Playlist قبل
الاشتراك مناسبًا، لكن تشغيل المحتوى يخضع للصلاحية.

### 5.4 Provider Activation

1.  المستخدم يفتح Device Information أو يفعّل الجهاز بالطريقة الحالية.
2.  التطبيق يستخدم MAC وفق النظام الحالي.
3.  Provider API يرجع LoginModel و`playlist[]`.
4.  تحويل Provider playlists إلى UnifiedPlaylist entries.
5.  تحديث Provider entries فقط.
6.  تقييم صلاحية Provider.
7.  إذا كان صالحًا، يمنح App-level free access.
8.  تظل Standalone Playlists محفوظة كما هي.
9.  عند Refresh لاحق، لا نحذف Standalone entries.

### 5.5 تبديل Playlist

1.  المستخدم يختار عنصرًا من القائمة الموحدة.
2.  التطبيق يحفظ Unified Playlist ID النشط.
3.  يحدد المصدر من `source`.
4.  يستعيد كاش نفس Playlist.
5.  يستدعي Data Manager للمصدر المناسب عند الحاجة.
6.  يحدّث Main/Context بالكتالوج الخاص بهذه Playlist.
7.  يستعيد Favorites/Recent الخاصة بنفس Playlist.
8.  يمنع تداخل البيانات مع Playlist السابقة.

### 5.6 انتهاء Provider أو الاشتراك

-   إذا انتهى Provider لكن Google Play Subscription نشط: يظل الوصول
    مسموحًا.
-   إذا انتهى الاشتراك لكن Provider صالح: يظل الوصول مسموحًا.
-   إذا انتهى الاثنان: يتوقف الوصول إلى المحتوى ويظهر Paywall/Access
    screen.
-   لا نحذف Playlists أو الكاش لمجرد انتهاء الصلاحية؛ تُحفظ بيانات
    المستخدم لحين استعادة الوصول، وفق سياسة المنتج.
-   عند استعادة صلاحية أحد المصدرين، يرجع التطبيق للعمل دون إعادة إضافة
    Playlists.

------------------------------------------------------------------------

## 6. خطوات التنفيذ --- الترتيب الإلزامي المقترح

يتم التنفيذ تدريجيًا، مع اختبار كل مرحلة قبل الانتقال إلى التالية.

### المرحلة 0 --- تثبيت الوضع الحالي (Audit)

**الهدف:** فهم الكود الفعلي قبل التعديل.

الملفات المطلوب مراجعتها: - `context/GlobalContext.tsx` -
`navigation/AppNavigator.tsx` - `HomeScreen.tsx` - `MainScreen.tsx` -
`PlaylistManagerScreen.tsx` - `AddPlaylistScreen.tsx` -
`EditPlaylistScreen.tsx` - `utils/storage.ts` -
`utils/standaloneStorage.ts` - `utils/standaloneActivityStorage.ts` -
`services/xtreamService.ts` - `services/m3uService.ts` - شاشات Live /
Movies / Series / Search / Favorites / Recent / Player - Theme المركزي

المخرجات: - خريطة لكل state وstorage وAPI. - معرفة كل الشاشات التي تعتمد
على Provider `profile`. - تحديد الكاش الموجود بالفعل. - تحديد ما يمكن
إعادة استخدامه وما يحتاج إضافة. - عدم تعديل الكود قبل اكتمال هذه
المراجعة.

### المرحلة 1 --- توحيد Models والقائمة

**الهدف:** تمثيل Provider وXtream وM3U في قائمة واحدة دون تغيير مصادرهم
الأصلية.

المهام: 1. إنشاء Unified Playlist model بعد مراجعة Models الحالية. 2.
كتابة mapper لتحويل Provider `playlist[]` إلى عناصر العرض الموحدة. 3.
تحويل Standalone playlists إلى نفس شكل العرض. 4. ضمان IDs فريدة باستخدام
namespace. 5. دمج القائمتين في Selector/Manager. 6. اختبار عدم وجود
تكرار أو Active status متعارض.

**معيار النجاح:** كل Playlist تظهر في قائمة واحدة مع مصدرها الصحيح، دون
كسر Provider أو Standalone storage.

### المرحلة 2 --- توحيد Home وPlaylist Manager

المهام: 1. تحويل Home إلى المدخل الموحد. 2. إضافة Add Playlist وDevice
Information. 3. عرض Provider وStandalone في My Playlists. 4. تفعيل
Playlist المختارة في GlobalContext. 5. تفعيل Playlist الجديدة تلقائيًا
بعد نجاح الحفظ. 6. الحفاظ على وظائف Edit/Delete. 7. عدم حذف أو تغيير
Provider login الحالي.

**معيار النجاح:** المستخدم يضيف أو يختار أو يعدّل Playlist من نفس النظام.

### المرحلة 3 --- GlobalContext وNavigation

المهام: 1. توسيع GlobalContext بحذر لإدارة Unified active playlist. 2.
الحفاظ على APIs القديمة التي تستخدمها Provider screens. 3. إضافة
readiness/restore flow واضح. 4. حفظ واستعادة آخر Playlist نشطة. 5. تعديل
AppNavigator لفتح آخر جلسة تلقائيًا عندما تكون الحالة صالحة. 6. توفير
طريق للعودة إلى Playlist Manager من Main. 7. عدم جعل وجود Standalone
playlist وحده يغيّر Provider state.

**معيار النجاح:** إعادة تشغيل التطبيق تعيد آخر Playlist دون خطوات يدوية.

### المرحلة 4 --- Playlist Data Manager

المهام: 1. بناء طبقة توجيه حسب `source`. 2. إعادة استخدام Provider API
logic. 3. استخدام `xtreamService.ts` لمصادر Xtream. 4. استخدام
`m3uService.ts` لمصادر M3U. 5. توحيد شكل Categories/Streams قدر الإمكان.
6. التعامل مع الفروق والحقول غير المتاحة في M3U. 7. منع طلب API غير
مناسب لنوع Playlist.

**معيار النجاح:** نفس Main Screen تستقبل بيانات صحيحة من المصادر
الثلاثة.

### المرحلة 5 --- Cache مستقل لكل Playlist

المهام: 1. مراجعة Provider cache الحالي وStandalone storage. 2. عدم
استخدام `saveMainData` لتخزين Standalone. 3. بناء/تعديل cache layer فقط
عند الحاجة. 4. عزل الكاش باستخدام Playlist ID + source. 5. عرض cache
أولًا عند الفتح إذا كان متاحًا. 6. تحديث الشبكة دون إخفاء المحتوى المحفوظ.
7. عدم حذف cache بسبب network failure. 8. تحديد سياسة refresh/TTL بعد
قياس أحجام البيانات وسلوك APIs.

**معيار النجاح:** تبديل Playlist لا يخلط الكتالوجات، والتطبيق يظل قادرًا
على عرض آخر بيانات محفوظة عند انقطاع الإنترنت.

### المرحلة 6 --- Favorites وRecent لكل Playlist

المهام: 1. الاحتفاظ بـ `standaloneActivityStorage.ts`. 2. التأكد من ربط
Standalone activity بـ Playlist ID النشطة. 3. مراجعة Provider
favorites/recent الحالية والحفاظ عليها. 4. عدم خلط IDs بين المصادر. 5.
التأكد من أن Favorites/Recent تتغير عند تبديل Playlist. 6. تحديد سلوك
العناصر التي لم تعد موجودة بعد تحديث Playlist.

**معيار النجاح:** نشاط كل Playlist مستقل، وProvider behavior لا يتغير.

### المرحلة 7 --- Access Manager

المهام: 1. تحديد واجهة Access state. 2. دمج نتيجة Provider validity
الحالية. 3. وضع abstraction لحالة Google Play subscription حتى قبل تنفيذ
Billing. 4. تطبيق قاعدة OR: Provider صالح أو اشتراك صالح. 5. تحديد حالات
loading/unknown/offline/expired. 6. عدم الاعتماد على AsyncStorage وحده
لمنح اشتراك دائم. 7. ربط Paywall بالوصول إلى المحتوى دون ربطه بمصدر
Playlist. 8. الحفاظ على Playlists والكاش عند انتهاء الصلاحية.

**معيار النجاح:** Provider صالح يعفي من الدفع بالكامل، والاشتراك الصالح
يسمح باستخدام كل المصادر، وانتهاء الاثنين يمنع الوصول.

### المرحلة 8 --- Google Play Billing وBackend التحقق

هذه مرحلة مستقلة بعد تجهيز Access Manager.

المهام: 1. تحديد المنتجات والأسعار والفترات والأسواق. 2. إعداد
Subscription products في Play Console. 3. دمج Google Play Billing في
Android. 4. تنفيذ purchase flow. 5. تنفيذ restore/re-sync. 6. تنفيذ
secure purchase verification من Backend. 7. التعامل مع
renewal/cancel/expiry/grace/account hold. 8. متابعة Real-time Developer
Notifications عند تجهيز Backend. 9. اختبار sandbox/test purchases وحالات
انتهاء الاشتراك. 10. مراجعة سياسات Google Play الحالية قبل الإطلاق.

**معيار النجاح:** لا يُمنح الوصول بناءً على نجاح واجهة الشراء وحدها؛ بل
بعد التحقق من حالة الشراء.

### المرحلة 9 --- Device ID مستقبلًا

**ليست ضمن التنفيذ الحالي.**

عند بناء Backend جديد: 1. تصميم Device ID ثابت وآمن. 2. إضافة طريقة
ربط/تسجيل بديلة إلى جانب MAC. 3. دعم استعادة الوصول إذا تعذر MAC أو
تغيّر. 4. تصميم آلية نقل/فك ربط الأجهزة حسب سياسة المنتج والموزعين. 5.
ربط Provider entitlement بالهوية الجديدة عند الحاجة. 6. الحفاظ على توافق
الأجهزة القديمة التي تعتمد MAC.

لا نؤجل تصميم النظام الحالي بسبب هذه الميزة، لكن يجب ألا نجعل MAC قيدًا
معماريًا دائمًا.

### المرحلة 10 --- الاختبار والإطلاق

اختبارات إلزامية: - Provider فقط. - Xtream فقط مع اشتراك. - M3U فقط مع
اشتراك. - Provider صالح + Standalone playlists شخصية. - Provider منتهي +
اشتراك نشط. - اشتراك منتهي + Provider صالح. - الاثنان منتهيان. - إعادة
تشغيل التطبيق واستعادة آخر Playlist. - Offline مع cache موجود. - Offline
دون cache. - فشل Provider API. - فشل Xtream. - فشل M3U. - إضافة Playlist
جديدة وتفعيلها. - تعديل وحذف Playlist. - تبديل متكرر بين مصادر مختلفة. -
Favorites/Recent لكل Playlist. - Android phone وAndroid TV وD-pad
focus. - Player وEmbedded/Fullscreen وList/Grid. - عدم تأثر Provider
flow الحالي.

------------------------------------------------------------------------

## 7. الملفات الحالية المعروفة

### Models

`models/model.ts` يحتوي على: - `LoginModel` - `Playlist` الخاصة بالـ
Provider - `Category` - `Stream` - `MovieInfo` - `SerieInfo` -
`Season` - `Episode` - `StandalonePlaylist` -
`StandalonePlaylistType = 'xtream' | 'm3u'`

لا نفترض أن M3U يملك نفس بيانات Series/Episodes المنظمة التي يوفرها
Xtream.

### Services

`services/xtreamService.ts`: - `testXtreamConnection` -
`getLiveCategories` - `getLiveStreams` - `getMovieCategories` -
`getMovies` - `getMovieInfo` - `getSeriesCategories` - `getSeries` -
`getSeriesInfo` - `buildXtreamPlaybackUrl`

تنبيه أمني: يوجد في النسخة التي تمت مراجعتها سابقًا log يطبع API URL وقد
يحتوي credentials. عند تعديل الملف يجب إزالة تسجيل URL الكامل أو أي
بيانات اعتماد.

`services/m3uService.ts`: - `loadM3uPlaylist` - `testM3uConnection` -
يبني بيانات Live/Movies/Series اعتمادًا على parsing وتصنيف group-title. -
تصنيف M3U إلى Movies/Series قد يكون heuristic وغير مضمون. - قد تتكرر IDs
إذا تكررت URL entries؛ يجب مراجعة ذلك قبل الاعتماد على IDs كهوية دائمة.

### Storage

`utils/standaloneStorage.ts`: تخزين Playlists المحلية والـ active
standalone ID.

`utils/standaloneActivityStorage.ts`: تخزين Favorites/Recent لكل
Standalone Playlist.

Provider storage الحالي: يبقى منفصلًا ولا نخلط بياناته ببيانات
Standalone.

### Screens

-   `HomeScreen.tsx`: يحتوي حاليًا على Provider device/login flow،
    و`TEST_MODE = true`، وmock login data، واختيار Provider profile يفتح
    Main. يجب الحفاظ على هذا السلوك أثناء دمج المدخل الموحد.
-   `PlaylistManagerScreen.tsx`: يعرض Standalone playlists، ويضيف ويعدّل
    ويحذف، لكن اختيار Playlist حاليًا يحدّث Active ID محليًا فقط ولا يحدّث
    GlobalContext ولا يفتح Main. هذه نقطة يجب إصلاحها.
-   `AddPlaylistScreen.tsx` و`EditPlaylistScreen.tsx`: موجودتان وتدعمان
    اختبار Xtream/M3U. يجب الحفاظ على وظائفهما.
-   `MainScreen.tsx`: Provider-oriented حاليًا ويحمّل Provider
    categories/streams/favorites/recent. يجب توسيعه بحذر ليستقبل مصدر
    Playlist نشط.
-   `AppNavigator.tsx`: initial route حاليًا يعتمد على Provider `profile`
    و`hasCachedData`، ويحتاج منطق استعادة Unified session.

**ملاحظة حول الملفات:** الملخص أعلاه مستند إلى نسخ سبق أن شاركها
المستخدم. قبل التعديل الفعلي، يجب طلب/فحص أحدث نسخة من الملفات ذات
الصلة، خصوصًا `GlobalContext.tsx` و`MainScreen.tsx` و`AppNavigator.tsx`،
وعدم الاعتماد على ملخص قديم باعتباره الكود الحالي.

------------------------------------------------------------------------

## 8. قيود وملاحظات تنفيذية مهمة

1.  لا تنشئ Backend لاستضافة Playlists؛ هذا ليس مطلوبًا في Standalone.
2.  Backend التحقق من Google Play Billing منفصل عن تخزين/تحميل
    Playlists.
3.  لا تجعل كل Playlist تحتاج اشتراكًا مستقلًا.
4.  Provider Activation يمنح وصولًا مجانيًا لكل VeloTV.
5.  لا تفصل Provider وStandalone في واجهة المستخدم؛ اجمعهما في Playlist
    Manager واحد.
6.  لا تفصل Main Screen إلى نسختين إلا إذا ظهر سبب تقني مثبت.
7.  لا تخلط Provider cache مع Standalone cache.
8.  لا تخلط Favorites/Recent بين Playlists.
9.  لا تفترض أن جميع المصادر توفر نفس البيانات.
10. لا تعتمد على MAC كهوية وحيدة في تصميم المستقبل؛ Device ID إضافة
    مستقبلية.
11. لا تضف ألوانًا محلية جديدة؛ استخدم Theme المركزي.
12. حافظ على سرعة Android TV remote focus.
13. لا تضف focus handlers غير ضرورية.
14. لا تحذف ميزات أو تغيّر UI قائمًا بلا موافقة.
15. لا تخمّن أسماء الدوال والحقول؛ افحص الملفات الفعلية.
16. نفّذ على مراحل، واختبر كل مرحلة قبل التالية.
17. لا تعتبر أي كود مقترح مطبقًا بالفعل قبل أن يؤكد المستخدم ذلك.
18. لا تضع credentials أو full authenticated URLs في logs.

------------------------------------------------------------------------

## 9. تعريف النجاح النهائي

يعتبر النظام ناجحًا عندما:

-   المستخدم يرى كل Playlists في قائمة واحدة.
-   يستطيع إضافة Xtream وM3U يدويًا.
-   تظهر Provider playlists تلقائيًا بعد تفعيل الجهاز.
-   Playlist الجديدة تصبح Active تلقائيًا بعد الحفظ الناجح.
-   التطبيق يفتح آخر Playlist نشطة تلقائيًا.
-   بيانات كل Playlist محفوظة في Cache مستقل.
-   يعمل Offline باستخدام آخر Cache صالح.
-   Favorites وRecent مستقلة لكل Playlist.
-   Main/Player experience موحدة قدر الإمكان.
-   Provider Activation صالح يمنح استخدام VeloTV بالكامل مجانًا.
-   بدون Provider صالح، يحتاج المستخدم لاشتراك Google Play نشط.
-   اشتراك Google Play يسمح باستخدام كل أنواع Playlists.
-   انتهاء أحد مصدري الصلاحية لا يمنع الوصول إذا كان المصدر الآخر صالحًا.
-   لا يؤدي دمج النظام إلى كسر Provider flow القديم.
-   يظل التطبيق سريعًا وقابلًا للاستخدام بالريموت على Android TV.

------------------------------------------------------------------------

## 10. تعليمات استكمال العمل في محادثة جديدة

عند إرسال هذا الملف إلى ChatGPT، استخدم التعليمات التالية:

> هذا هو المرجع المعتمد لمشروع VeloTV. اقرأ الملف كاملًا واعتبر قسم
> "القرارات المعتمدة" هو مصدر الحقيقة. لا تغيّر القرارات أو تقترح فصل
> Provider وStandalone في تجربة المستخدم. نريد Unified Playlist System
> مع Data Sources منفصلة داخليًا. Provider Activation يمنح Full VeloTV
> Access مجانًا، وإلا يحتاج المستخدم Google Play Subscription. استعادة
> آخر Playlist والكاش مطلوبة. MAC مستخدم حاليًا، وDevice ID ميزة مستقبلية
> عند بناء Backend جديد. قبل كتابة أي كود، راجع أحدث الملفات الفعلية،
> وابدأ من المرحلة التالية غير المكتملة، ولا تفترض أن أي مرحلة نُفذت
> لمجرد أنها موصوفة هنا. حافظ على كل الميزات الحالية وTheme المركزي
> وسرعة Android TV remote focus. نفّذ خطوة واحدة في كل مرة واختبرها.

### سجل التنفيذ

حدّث هذا السجل مع تقدم العمل:

  المرحلة                                          الحالة        ملاحظات
  ------------------------------------------------ ------------- --------------------
  0\. Audit                                        Not started   
  1\. Unified Models                               Not started   
  2\. Unified Home/Manager                         Not started   
  3\. Context/Navigation/Restore                   Not started   
  4\. Playlist Data Manager                        Not started   
  5\. Per-playlist Cache                           Not started   
  6\. Favorites/Recent                             Not started   
  7\. Access Manager                               Not started   
  8\. Google Play Billing + Backend verification   Not started   
  9\. Device ID future work                        Deferred      يحتاج Backend جديد
  10\. Full testing                                Not started   

**قاعدة:** لا تغيّر حالة أي مرحلة إلى Completed إلا بعد تنفيذها واختبارها
فعليًا مع المستخدم.
