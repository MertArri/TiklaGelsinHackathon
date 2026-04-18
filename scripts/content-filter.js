/* ───────────────────────────────────────────────────
   Content Filter v2 — advanced profanity & harassment blocker
   Catches exact words, obfuscated spellings, separator tricks,
   character repetition, leet-speak, suffix variations.
   ─────────────────────────────────────────────────── */

(function () {

  /* ════════════════════════════════════════════════
     1. WORD LISTS
     ════════════════════════════════════════════════ */

  // ── Turkish: profanity + sexual harassment + predator ──
  var TR = [
    // profanity core
    'amk','aq','amına','amina','amcık','amcik',
    'orospu','orospuçocuğu','orospucocugu','oç','oc',
    'piç','pic','piçkurusu',
    'sik','sikerim','sikeyim','siktir','siktirgit','sikmek',
    'yarrak','yarak','yarag',
    'taşak','tasak','taşşak','tassak',
    'göt','got','götlek','gotlek','götveren','gotveren',
    'döl','dol',
    'kaltak','kevaşe','kevase','kahpe',
    'pezevenk','puşt','pust',
    'ibne','gavat','top',
    // insults
    'dangalak','gerizekalı','gerizekali','gerzek',
    'salak','aptal','angut','mal','manyak',
    'hıyar','hiyar','enayi','embesil',
    'kodumun','kodumunun',
    'ananı','anani','ananın','ananin','babanı','babani',
    'yavşak','yavsak','şerefsiz','serefsiz',
    'alçak','alcak','namussuz','ahlaksız','ahlaksiz',
    'haysiyetsiz','kepaze','rezil',
    // sexual predator / harassment
    'sapık','sapik','sapıklık','sapiklik',
    'taciz','tacizci','tacizcisi',
    'tecavüz','tecavuz','tecavüzcü','tecavuzcu',
    'pedofili','pedofil','sübyancı','subyanci',
    'ensest','iğrenç','igrenc',
    'lezbiyen','travesti',  // only when used as slurs
    'fetişist','fetisist',
    'röntgenci','rontgenci','dikizci',
    'sarkıntılık','sarkintlik',
    'cinsel istismar','cinsel taciz',
    // leet / abbreviation variants
    's2m','s2k','mk','awk','sktr','sktir','sgtr',
    'am suyu','am sıvısı','got delig','got veren'
  ];

  // ── English: profanity + predator ──
  var EN = [
    'fuck','fucker','fucking','fucked','fuckoff',
    'shit','shitty','bullshit',
    'bitch','bitches',
    'ass','asshole','arsehole','arse',
    'bastard','dick','dickhead',
    'cock','cocksucker',
    'pussy','cunt','twat',
    'damn','damned',
    'whore','slut','skank','hoe',
    'nigger','nigga','negro',
    'faggot','fag','dyke',
    'retard','retarded',
    'motherfucker','mf','stfu','wtf','gtfo',
    'dumbass','jackass','dipshit',
    'piss','wanker','prick','douche','douchebag',
    // predator / harassment
    'pervert','perverted','pedo','pedophile','paedophile',
    'rapist','rape','molest','molester',
    'creep','creepy','stalker','groper','groomer',
    'incest','voyeur','flasher',
    'sexual assault','sexual abuse','child abuse',
    'jailbait','nonce'
  ];

  // ── German ──
  var DE = [
    'scheiße','scheisse','arschloch','fotze','hurensohn','wichser',
    'fick','ficken','miststück','miststuck','drecksau','schlampe',
    'vollidiot','spanner','vergewaltiger','perversling','missbrauch'
  ];

  // ── French ──
  var FR = [
    'merde','putain','connard','connasse','enculé','encule',
    'salaud','salope','bordel','foutre','nique','batard','bâtard',
    'pédophile','pedophile','violeur','pervers','harceleur'
  ];

  // ── Spanish ──
  var ES = [
    'mierda','puta','puto','joder','coño','cono','pendejo',
    'cabron','cabrón','chingar','verga','culero',
    'maricón','maricon','gilipollas','hostia','culo',
    'violador','acosador','pervertido','pedófilo','pedofilo'
  ];

  // ── Arabic (transliterated) ──
  var AR = [
    'kuss','sharmuta','sharmouta','ibn el sharmouta','kalb','hmar',
    'ahbal','khawal','manyak','ya hmar','ya kalb',
    'moutahawwil','mutaharis'
  ];

  // ── Russian (transliterated) ──
  var RU = [
    'blyat','blyad','suka','pizdec','nahui','mudak','dolbaeb',
    'ebat','huy','gandon','pidoras','debil',
    'iznasilovanie','izvraschenec','pedofil'
  ];

  /* ════════════════════════════════════════════════
     2. CORE ROOTS — short stems caught as substrings
     Even with suffixes, separators, or concatenation.
     ════════════════════════════════════════════════ */
  var ROOTS = [
    // Turkish roots
    'amk','amq','amcik','amcık',
    'orospu','piç','pic',
    'sik','sik','yarr','yarak','yarag',
    'tasak','tassak','tasşak',
    'gotv','gotl','gotveren',
    'pezevenk','kahpe','kaltak','kevase',
    'sapik','sapık',
    'taciz','tecavuz','tecavüz',
    'pedofil','subyanci','sübyancı',
    'ensest','dikizci','rontgenci','röntgenci',
    // English roots
    'fuck','shit','bitch','cunt','twat',
    'nigge','faggo','retard',
    'pervert','pedo','pedoph',
    'rapist','molest','grope','groom',
    'incest','voyeur','stalk',
    // German
    'fotze','wichs','ficke','hurensohn',
    'vergewaltig','perversling',
    // French
    'nique','encul','violeur',
    // Spanish
    'chinga','violador','acosador',
    // Russian
    'blyat','blyad','pizdec','nahui'
  ];


  /* ════════════════════════════════════════════════
     3. NORMALISATION PIPELINE
     ════════════════════════════════════════════════ */

  // Step A: lowercase + transliterate accents & Turkish chars
  function transliterate(text) {
    return text
      .toLowerCase()
      .replace(/[ıİ]/g, 'i')
      .replace(/[şŞ]/g, 's')
      .replace(/[çÇ]/g, 'c')
      .replace(/[ğĞ]/g, 'g')
      .replace(/[üÜ]/g, 'u')
      .replace(/[öÖ]/g, 'o')
      .replace(/[âÂ]/g, 'a')
      .replace(/[ß]/g, 'ss')
      .replace(/[éèêë]/g, 'e')
      .replace(/[àáâäã]/g, 'a')
      .replace(/[ùúûü]/g, 'u')
      .replace(/[òóôöõ]/g, 'o')
      .replace(/[ìíîï]/g, 'i')
      .replace(/[ñ]/g, 'n')
      .replace(/[ý]/g, 'y');
  }

  // Step B: leet-speak decode
  function deleet(text) {
    return text
      .replace(/[0@]/g, 'o')
      .replace(/1/g, 'i')
      .replace(/3/g, 'e')
      .replace(/4/g, 'a')
      .replace(/5/g, 's')
      .replace(/7/g, 't')
      .replace(/8/g, 'b')
      .replace(/\$/g, 's')
      .replace(/\+/g, 't')
      .replace(/!/g, 'i')
      .replace(/\|/g, 'l')
      .replace(/ph/g, 'f');
  }

  // Step C: strip ALL non-letter characters (catches s.a.p.ı.k, s-i-k, f_u_c_k)
  function stripSeparators(text) {
    return text.replace(/[^a-z]/g, '');
  }

  // Step D: collapse repeated characters (fuuuck → fuck, siiik → sik)
  function dedup(text) {
    return text.replace(/(.)\1{1,}/g, '$1');
  }

  // Full pipeline → produces a clean comparable string
  function fullNorm(text) {
    return dedup(stripSeparators(deleet(transliterate(text))));
  }

  // Lighter pipeline — keeps spaces (for token splitting)
  function tokenNorm(text) {
    return deleet(transliterate(text)).replace(/[^a-z\s]/g, ' ');
  }


  /* ════════════════════════════════════════════════
     4. BUILD LOOKUP STRUCTURES
     ════════════════════════════════════════════════ */

  var ALL = [].concat(TR, EN, DE, FR, ES, AR, RU);

  // Exact-match set (normalised)
  var exactSet = {};
  for (var i = 0; i < ALL.length; i++) {
    var key = fullNorm(ALL[i]);
    if (key) exactSet[key] = true;
  }

  // Normalised roots for substring scanning
  var normRoots = [];
  for (var r = 0; r < ROOTS.length; r++) {
    var nr = fullNorm(ROOTS[r]);
    if (nr && nr.length >= 2) normRoots.push(nr);
  }
  // Deduplicate
  normRoots = normRoots.filter(function (v, i, a) { return a.indexOf(v) === i; });

  // Multi-word phrases (normalised with spaces)
  var multiWordPhrases = [];
  for (var m = 0; m < ALL.length; m++) {
    if (ALL[m].indexOf(' ') !== -1) {
      multiWordPhrases.push(fullNorm(ALL[m]));
    }
  }


  /* ════════════════════════════════════════════════
     5. DETECTION ENGINE
     ════════════════════════════════════════════════ */

  function containsBannedWord(text) {
    if (!text || !text.trim()) return false;

    // ── Pass 1: exact token match ──
    var tokens = tokenNorm(text).split(/\s+/).filter(Boolean);
    for (var t = 0; t < tokens.length; t++) {
      var tok = dedup(tokens[t]);
      if (exactSet[tok]) return true;
    }

    // ── Pass 2: stripped-string root scan ──
    // Catches obfuscation: s.a.p.ı.k  →  sapik  (contains root "sapik")
    var stripped = fullNorm(text);

    for (var ri = 0; ri < normRoots.length; ri++) {
      if (stripped.indexOf(normRoots[ri]) !== -1) return true;
    }

    // ── Pass 3: multi-word phrase scan ──
    for (var mi = 0; mi < multiWordPhrases.length; mi++) {
      if (stripped.indexOf(multiWordPhrases[mi]) !== -1) return true;
    }

    // ── Pass 4: sliding-window for 2-token combinations ──
    // catches "orospu çocuğu" even if written as "orospu    çocuğu"
    for (var s = 0; s < tokens.length - 1; s++) {
      var pair = dedup(tokens[s]) + dedup(tokens[s + 1]);
      if (exactSet[pair]) return true;
      // Also check if the pair contains a root
      for (var pr = 0; pr < normRoots.length; pr++) {
        if (pair.indexOf(normRoots[pr]) !== -1) return true;
      }
    }

    return false;
  }


  /* ════════════════════════════════════════════════
     6. PUBLIC API
     ════════════════════════════════════════════════ */

  window.contentFilterCheck = function (text) {
    if (containsBannedWord(text)) {
      if (typeof showToast === 'function') {
        showToast('⚠️ Mesajında uygunsuz ifade tespit edildi. Lütfen düzenle ve tekrar dene.');
      }
      return false;
    }
    return true;
  };


  /* ════════════════════════════════════════════════
     7. LIVE INPUT FEEDBACK
     ════════════════════════════════════════════════ */

  function attachLiveFilter(el) {
    if (el._cfBound) return;
    el._cfBound = true;

    el.addEventListener('input', function () {
      if (containsBannedWord(el.value)) {
        el.style.borderColor = '#E03434';
        if (!el.nextElementSibling || !el.nextElementSibling.classList.contains('cf-warn')) {
          var warn = document.createElement('div');
          warn.className = 'cf-warn';
          warn.style.cssText = 'color:#E03434;font-size:11px;font-weight:600;margin-top:4px;';
          warn.textContent = '⚠️ Uygunsuz ifade tespit edildi';
          el.parentNode.insertBefore(warn, el.nextSibling);
        }
      } else {
        el.style.borderColor = '';
        var existing = el.nextElementSibling;
        if (existing && existing.classList.contains('cf-warn')) {
          existing.remove();
        }
      }
    });
  }

  function bindAll() {
    var targets = document.querySelectorAll(
      'textarea, input[type="text"][placeholder]'
    );
    for (var i = 0; i < targets.length; i++) {
      if (targets[i].id === 'addressInput') continue;
      attachLiveFilter(targets[i]);
    }
  }

  document.addEventListener('DOMContentLoaded', bindAll);
  window.addEventListener('load', function () {
    bindAll();
    setInterval(bindAll, 2000);
  });

})();
