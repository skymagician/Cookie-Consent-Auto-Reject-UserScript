// ==UserScript==
// @name         Cookie Consent Auto-Reject
// @name:zh      Cookie 同意自动处理
// @name:zh-CN   Cookie 同意自动处理
// @namespace    https://github.com/skymagician/Cookie-Consent-Auto-Reject-UserScript
// @version      1.0.0
// @description  自动处理网站的 Cookie 同意弹窗：只保留必要 Cookie，可选 Cookie（统计/广告/营销/个性化等）一律关闭。若某网站因此功能异常，可一键为该站开启“功能性 Cookie”并重新选择。
// @description:en Automatically answers cookie consent banners: keep strictly necessary cookies only, turn every optional category off. Per-site opt-in for functional cookies when a site breaks.
// @author       skymagician
// @license      MIT
// @homepageURL  https://github.com/skymagician/Cookie-Consent-Auto-Reject-UserScript
// @supportURL   https://github.com/skymagician/Cookie-Consent-Auto-Reject-UserScript/issues
// @downloadURL  https://raw.githubusercontent.com/skymagician/Cookie-Consent-Auto-Reject-UserScript/main/Cookie-Consent-Auto-Reject.user.js
// @updateURL    https://raw.githubusercontent.com/skymagician/Cookie-Consent-Auto-Reject-UserScript/main/Cookie-Consent-Auto-Reject.user.js
// @match        *://*/*
// @run-at       document-end
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.registerMenuCommand
// ==/UserScript==

(async function () {
    'use strict';

    const TAG = '[CookieAuto]';
    const IS_TOP = window.top === window;
    const PW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window; // 页面上下文（用于调用 CMP 的 JS API）

    /* ------------------------------------------------------------------ *
     * 站点设置（按顶层站点保存）
     * ------------------------------------------------------------------ */
    function topHost() {
        if (IS_TOP) return location.hostname;
        try { return window.top.location.hostname; } catch (e) { /* 跨域 */ }
        try {
            const ao = location.ancestorOrigins;
            if (ao && ao.length) return new URL(ao[ao.length - 1]).hostname;
        } catch (e) { /* ignore */ }
        try { if (document.referrer) return new URL(document.referrer).hostname; } catch (e) { /* ignore */ }
        return location.hostname;
    }
    const SITE = topHost().replace(/^www\./, '');
    const STORE_KEY = 'ccAutoSites';

    async function loadSites() {
        try {
            if (typeof GM_getValue === 'function') return GM_getValue(STORE_KEY, {}) || {};
            if (typeof GM !== 'undefined' && GM.getValue) return (await GM.getValue(STORE_KEY, {})) || {};
        } catch (e) { /* ignore */ }
        try { return JSON.parse(localStorage.getItem('__ccAutoSites') || '{}'); } catch (e) { return {}; }
    }
    async function saveSites(v) {
        try {
            if (typeof GM_setValue === 'function') return GM_setValue(STORE_KEY, v);
            if (typeof GM !== 'undefined' && GM.setValue) return await GM.setValue(STORE_KEY, v);
        } catch (e) { /* ignore */ }
        try { localStorage.setItem('__ccAutoSites', JSON.stringify(v)); } catch (e) { /* ignore */ }
    }

    const sites = await loadSites();
    const siteCfg = sites[SITE] || {};
    const ALLOW_FUNCTIONAL = !!siteCfg.functional; // 该站是否保留功能性 Cookie
    const DISABLED = !!siteCfg.disabled;

    async function setSiteCfg(patch) {
        const all = await loadSites();
        all[SITE] = Object.assign({}, all[SITE], patch);
        Object.keys(all[SITE]).forEach(k => { if (!all[SITE][k]) delete all[SITE][k]; });
        if (!Object.keys(all[SITE]).length) delete all[SITE];
        await saveSites(all);
    }

    /* ------------------------------------------------------------------ *
     * 清除本站已保存的同意记录（用于“重新选择”）
     * ------------------------------------------------------------------ */
    const CONSENT_STORE_RE = /consent|cookie|optanon|gdpr|ccpa|cmp|didomi|euconsent|eupubconsent|^uc_|usercentrics|cky|cmplz|klaro|_iub|iubenda|borlabs|osano|axeptio|truste|notice_|fccdcf|fcnec|^_sp_|sp_consent|tcf|qc_|cookielaw|moove|termly|cookiefirst|cookiehub|cookiescript|onetrust/i;

    function clearConsentStorage() {
        const names = document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(Boolean);
        const parts = location.hostname.split('.');
        const domains = [''];
        for (let i = 0; i < parts.length - 1; i++) domains.push('; domain=.' + parts.slice(i).join('.'));
        const paths = ['/', location.pathname.replace(/\/[^/]*$/, '/') || '/'];
        names.filter(n => CONSENT_STORE_RE.test(n)).forEach(n => {
            domains.forEach(d => paths.forEach(p => {
                document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=${p}${d}`;
            }));
        });
        [localStorage, sessionStorage].forEach(s => {
            try {
                Object.keys(s).filter(k => CONSENT_STORE_RE.test(k) && k !== '__ccAutoSites').forEach(k => s.removeItem(k));
            } catch (e) { /* ignore */ }
        });
    }

    async function reconsent(functional) {
        await setSiteCfg({ functional });
        clearConsentStorage();
        location.reload();
    }

    /* ------------------------------------------------------------------ *
     * 菜单
     * ------------------------------------------------------------------ */
    if (IS_TOP) {
        const reg = typeof GM_registerMenuCommand === 'function' ? GM_registerMenuCommand
            : (typeof GM !== 'undefined' && GM.registerMenuCommand) ? GM.registerMenuCommand.bind(GM) : null;
        if (reg) {
            reg(ALLOW_FUNCTIONAL ? `✅ ${SITE}：已允许功能性 Cookie（点此改回仅必要并重选）`
                                 : `🔧 ${SITE}：网站异常？允许功能性 Cookie 并重选`,
                () => reconsent(!ALLOW_FUNCTIONAL));
            reg(`🔄 ${SITE}：清除同意记录并重新自动选择`, () => reconsent(ALLOW_FUNCTIONAL));
            reg(DISABLED ? `▶️ 在 ${SITE} 上启用本脚本` : `⏸ 在 ${SITE} 上停用本脚本`, async () => {
                await setSiteCfg({ disabled: !DISABLED });
                location.reload();
            });
        }
    }
    if (DISABLED) return;

    /* ------------------------------------------------------------------ *
     * 关键词（多语言）
     * ------------------------------------------------------------------ */
    // 弹窗内出现这些词才视为 Cookie/隐私同意弹窗
    const COOKIE_WORDS = /cookie|consent|gdpr|rgpd|ccpa|クッキー|쿠키|куки|einwilligung|consentement|consentimento|consenso|toestemming|zgod|samtycke|samtykke/i;

    // “拒绝 / 仅必要”按钮
    const REJECT_RE = new RegExp([
        // English
        '^(?:reject|decline|deny|refuse|disagree)(?: all| everything| cookies| all cookies| optional cookies| non-essential cookies| additional cookies)?$',
        'reject (?:all|optional|non-?essential|additional)', 'decline (?:all|optional|non-?essential)', 'deny all', 'refuse all',
        '(?:only|just) (?:the )?(?:strictly )?(?:necessary|essential|required)', '(?:necessary|essential|required) (?:cookies )?only',
        'use (?:only )?(?:strictly )?(?:necessary|essential) cookies(?: only)?', 'accept (?:only )?(?:strictly )?(?:necessary|essential|required)(?: cookies)?(?: only)?',
        'allow (?:only )?(?:strictly )?(?:necessary|essential|required)(?: cookies)?(?: only)?',
        'continue without (?:accepting|agreeing|cookies)', "(?:i )?(?:do not|don't) (?:accept|agree|consent)", '^no,? thanks?$', '^no$',
        'opt[ -]?out of all',
        // 中文
        '拒绝', '拒絕', '不同意', '不接受', '仅(?:接受|允许|使用|保留)?(?:严格)?必(?:要|需)', '只(?:接受|允许|使用|保留)?(?:严格)?必(?:要|需)',
        '僅(?:接受|允許|使用)?必(?:要|需)', '仅限必(?:要|需)', '必(?:要|需)(?:的)?(?:cookie|cookies)?(?:即可|就好)', '不允许', '不允許',
        // Deutsch
        'ablehnen', 'alle ablehnen', 'nur (?:technisch )?(?:notwendige|essenzielle|erforderliche|essentielle)', 'weiter ohne (?:einwilligung|zustimmung|akzeptieren)',
        'verweigern', 'nicht zustimmen',
        // Français
        'tout refuser', '^refuser', 'continuer sans accepter', '(?:uniquement|seulement) (?:les )?(?:cookies )?(?:nécessaires|essentiels|strictement)', 'je refuse', 'refuser tout',
        // Español / Português
        'rechazar', 'solo (?:las )?(?:cookies )?(?:necesarias|esenciales)', 'rejeitar', 'recusar', 'apenas (?:os )?(?:cookies )?(?:necessários|essenciais)',
        // Italiano
        'rifiuta', 'solo (?:i )?(?:cookie )?(?:necessari|essenziali|tecnici)', 'continua senza accettare',
        // Nederlands
        'weigeren', 'alles weigeren', 'alleen (?:noodzakelijke|essentiële|functionele)',
        // Polski / Svenska / Dansk / Norsk / Suomi / Čeština
        'odrzuć', 'odrzucam', 'tylko niezbędne', 'avvisa', 'avböj', 'neka', 'endast nödvändiga', 'afvis', 'kun nødvendige', 'avslå', 'hylkää', 'odmítnout',
        // 日本語 / 한국어 / Русский / Türkçe
        '拒否', '必須(?:の)?(?:cookie|クッキー)?のみ', '必要(?:な)?(?:cookie|クッキー)?のみ', '同意しない', '거부', '필수(?: 쿠키)?만', '동의하지 않음',
        'отклонить', 'отказаться', 'только необходимые', 'reddet', 'sadece gerekli',
    ].join('|'), 'i');

    // “全部接受”——安全排除，绝不点击
    const ACCEPT_ALL_RE = /accept all|allow all|agree to all|accept & close|accept and close|全部(?:接受|同意|允许)|接受(?:全部|所有)|同意(?:全部|所有)|允许(?:全部|所有)|alle akzeptieren|alle zulassen|alles akzeptieren|tout accepter|aceptar todo|aceitar tudo|accetta tutto|alles accepteren|すべて(?:受け入れ|同意|許可)|모두 (?:동의|허용|수락)|принять все/i;

    // “设置 / 自定义”按钮
    const SETTINGS_RE = new RegExp([
        'manage', 'customi[sz]e', 'settings', 'preferences', 'options', 'more options', 'configure', 'choose', 'let me choose', 'details', 'show purposes',
        '设置', '設定', '设定', '管理', '自定义', '自定義', '偏好', '更多选项', '选项', '详细', '詳細',
        'einstellungen', 'anpassen', 'individuell', 'konfigurieren', 'mehr optionen', 'auswahl',
        'paramètres', 'paramétrer', 'personnaliser', 'gérer', 'préférences', 'configurar', 'personalizar', 'gestionar', 'preferencias', 'gerir',
        'preferenze', 'personalizza', 'gestisci', 'impostazioni', 'instellingen', 'aanpassen', 'voorkeuren',
        'ustawienia', 'dostosuj', 'inställningar', 'indstillinger', 'innstillinger', 'asetukset', 'nastavení',
        'カスタマイズ', '管理', '설정', '관리', 'настро', 'ayarlar',
    ].join('|'), 'i');

    // “保存 / 确认我的选择”按钮
    const SAVE_RE = new RegExp([
        'save', 'confirm', 'submit', '\\bapply\\b', 'allow selection', 'accept selected', 'accept selection', 'allow selected', '\\bdone\\b', '\\bupdate\\b',
        '保存', '儲存', '确认', '確認', '确定', '確定', '提交', '应用', '允许所选', '接受所选', '接受已选', '同意所选', '完成',
        'speichern', 'bestätigen', 'anwenden', 'auswahl (?:erlauben|zulassen|akzeptieren|übernehmen)', 'übernehmen',
        'enregistrer', 'confirmer', 'valider', 'accepter la sélection', 'guardar', 'confirmar', 'aceptar selección', 'salvar',
        'salva', 'conferma', 'accetta selezionat', 'opslaan', 'bevestigen', 'selectie toestaan',
        'zapisz', 'potwierdź', '\\bspara\\b', 'bekräfta', '\\bgem\\b', '\\blagre\\b', 'tallenna', 'uložit',
        '保存', '確認', '저장', '확인', 'сохранить', 'подтвердить', 'kaydet', 'onayla',
    ].join('|'), 'i');

    // “付费或同意”模式（拒绝 = 订阅），此类按钮绝不点击，整个弹窗留给用户处理
    const PAY_RE = /abonnier|abonnement|\babo\b|pur-?abo|subscri|abbona|abbonati|s'abonner|suscrib|assinar|werbefrei|ad-?free|without ads|ohne werbung|sans pub|senza pubblicità|订阅|訂閱|付费|付費|購読|구독/i;

    // 必要类别（保持开启/不动）
    const NECESSARY_RE = /necessary|essential|strictly|required|technical|security|always active|必要|必需|必须|必須|严格|嚴格|基本|notwendig|essenziell|essentiell|erforderlich|technisch|nécessaire|essentiel|necesari|esencial|necessari|essenziali|tecnic|noodzakelijk|niezbędne|nödvändig|nødvendig|välttämätön|nezbytn|필수|необходим|gerekli/i;

    // 功能性类别（仅当本站允许时开启）
    const FUNCTIONAL_RE = /functional|functionality|preference|功能|偏好|喜好|funktional|präferenz|fonctionnel|préférence|funcional|preferencia|funzional|preferenz|functioneel|voorkeur|funkcjonaln|funktion|toiminnalli|機能|기능|функционал/i;

    /* ------------------------------------------------------------------ *
     * 工具函数
     * ------------------------------------------------------------------ */
    const log = (...a) => console.info(TAG, ...a);

    function isVisible(el) {
        if (!el || !el.isConnected) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return false;
        let n = el;
        while (n && n.nodeType === 1) {
            const s = getComputedStyle(n);
            if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
            n = n.parentElement || (n.getRootNode && n.getRootNode().host) || null;
        }
        return true;
    }

    // 按“扁平树”取文本：穿透 Shadow DOM 与 <slot> 投影（innerText 读不到这些）
    function deepText(node, limit = 20000) {
        let out = '';
        const walk = n => {
            if (out.length > limit) return;
            if (n.nodeType === 3) { out += n.nodeValue; return; }
            if (n.nodeType !== 1 && n.nodeType !== 11) return;
            if (n.nodeType === 1 && /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(n.tagName)) return;
            if (n.tagName === 'SLOT') {
                const as = n.assignedNodes({ flatten: true });
                (as.length ? as : [...n.childNodes]).forEach(walk);
                return;
            }
            if (n.shadowRoot) { walk(n.shadowRoot); out += ' '; return; }
            for (const c of n.childNodes) walk(c);
            if (n.nodeType === 1 && /^(DIV|P|LI|BUTTON|H\d|SECTION|LABEL|TR)$/.test(n.tagName)) out += ' ';
        };
        walk(node);
        return out.replace(/\s+/g, ' ').trim();
    }
    const elText = el => {
        const t = (el.innerText || '').trim();
        return (t.length >= 20 || !el.querySelector) ? t : (deepText(el) || t);
    };

    function textOf(el) {
        const t = (el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title'))) || '';
        const v = el.tagName === 'INPUT' ? el.value : ((el.innerText || '').trim() || deepText(el, 200) || el.textContent || '');
        const s = (v.trim() || t).replace(/\s+/g, ' ').trim();
        return s;
    }

    // 深度查询（含开放的 Shadow DOM）
    function qsaDeep(root, sel, out = []) {
        if (!root) return out;
        root.querySelectorAll(sel).forEach(e => out.push(e));
        const all = root.querySelectorAll('*');
        for (const e of all) if (e.shadowRoot) qsaDeep(e.shadowRoot, sel, out);
        return out;
    }

    function click(el) {
        try {
            el.scrollIntoView && el.scrollIntoView({ block: 'nearest' });
        } catch (e) { /* ignore */ }
        ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(t => {
            try { el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })); } catch (e) { /* ignore */ }
        });
        el.click();
    }

    const BUTTON_SEL = 'button, a, [role="button"], input[type="button"], input[type="submit"], [class*="btn"], [class*="button"], [onclick]';

    function findButton(container, re, opts) {
        return findButtons(container, re, opts)[0] || null;
    }

    // 返回所有匹配的（最内层）按钮
    function findButtons(container, re, { exclude = ACCEPT_ALL_RE, maxLen = 60 } = {}) {
        const cands = qsaDeep(container, BUTTON_SEL);
        if (container.matches && container.matches(BUTTON_SEL)) cands.unshift(container);
        const found = [];
        for (const b of cands) {
            const t = textOf(b);
            if (!t || t.length > maxLen) continue;
            if (!re.test(t)) continue;
            if (re === REJECT_RE && PAY_RE.test(t)) continue;
            if (exclude && exclude.test(t) && !(re === REJECT_RE && /necessary|essential|必要|必需|notwendig|nécessaire|necesari|necessari|必須/i.test(t))) continue;
            if (!isVisible(b)) continue;
            // 链接：只接受像按钮的（避免点到隐私政策链接跳转）
            if (b.tagName === 'A') {
                const href = b.getAttribute('href') || '';
                if (href && !/^(#|javascript:)/i.test(href) && b.getAttribute('role') !== 'button') continue;
            }
            found.push(b);
        }
        // 去掉包含其他匹配项的外层元素（如包着按钮的 div.btn-wrap）
        return found.filter(a => !found.some(b => b !== a && a.contains(b)));
    }

    // 逐项拒绝（如“分类 A [拒绝] [同意]”、“分类 B [拒绝] [同意]”…）：全部点“拒绝”后再保存
    function rejectEach(c, name) {
        const rs = findButtons(c, REJECT_RE);
        if (rs.length < 2) return false;
        rs.forEach(b => { if (b.getAttribute('aria-pressed') !== 'true') click(b); });
        const sv = findButton(c, SAVE_RE);
        if (sv) click(sv);
        finish(`${name}：逐项拒绝 ${rs.length} 项${sv ? '并保存（' + textOf(sv) + '）' : ''}`);
        return true;
    }

    /* ------------------------------------------------------------------ *
     * 开关处理
     * ------------------------------------------------------------------ */
    const TOGGLE_SEL = 'input[type="checkbox"], [role="switch"], [role="checkbox"]';

    function toggleState(t) {
        if (t.tagName === 'INPUT') return t.checked;
        return t.getAttribute('aria-checked') === 'true';
    }
    function toggleDisabled(t) {
        return t.disabled || t.getAttribute('aria-disabled') === 'true' || t.hasAttribute('readonly');
    }

    function toggleLabel(t, container) {
        let s = t.getAttribute('aria-label') || '';
        if (t.id) {
            try {
                const root = t.getRootNode();
                const l = root.querySelector(`label[for="${CSS.escape(t.id)}"]`);
                if (l) s += ' ' + textOf(l);
            } catch (e) { /* ignore */ }
        }
        const lb = t.getAttribute('aria-labelledby');
        if (lb) lb.split(/\s+/).forEach(id => {
            const e = t.getRootNode().getElementById ? t.getRootNode().getElementById(id) : document.getElementById(id);
            if (e) s += ' ' + textOf(e);
        });
        // 向上找只包含这一个开关的最大祖先，取其文本作为分类名
        let n = t.parentElement, best = null;
        for (let i = 0; n && n !== container && i < 8; i++, n = n.parentElement) {
            if (n.querySelectorAll(TOGGLE_SEL).length > 1) break;
            best = n;
        }
        if (best && s.trim().length < 3) s += ' ' + elText(best).slice(0, 120);
        s += ' ' + (t.id || '') + ' ' + (t.name || '') + ' ' + (t.value || '');
        return s.replace(/\s+/g, ' ').trim();
    }

    // 将容器内开关设置为：必要=不动，功能性=按站点设置，其他=关闭。返回开关数量
    function applyToggles(container) {
        const toggles = qsaDeep(container, TOGGLE_SEL);
        let count = 0;
        for (const t of toggles) {
            if (toggleDisabled(t)) continue;
            const label = toggleLabel(t, container);
            // 忽略“全选”之外的无关复选框（如“记住我的选择”、“不再显示”）
            if (/remember|don'?t show|记住|不再/i.test(label) && !COOKIE_WORDS.test(label)) continue;
            count++;
            let want;
            const notNecessary = /not (?:strictly )?(?:necessary|essential|required)|non-?(?:essential|necessary)|nicht (?:notwendig|erforderlich)|非必要|非必需|optional/i.test(label);
            if (!notNecessary && NECESSARY_RE.test(label) && !FUNCTIONAL_RE.test(label.replace(NECESSARY_RE, ''))) {
                continue; // 必要类：保持原样
            } else if (FUNCTIONAL_RE.test(label)) {
                want = ALLOW_FUNCTIONAL;
            } else {
                want = false;
            }
            if (toggleState(t) !== want) {
                const tgt = (t.tagName === 'INPUT' && !isVisible(t) && t.closest('label')) || t;
                click(tgt);
                if (toggleState(t) !== want && t.tagName === 'INPUT') {
                    // 部分自定义开关点击不生效，直接设置
                    t.checked = want;
                    t.dispatchEvent(new Event('input', { bubbles: true }));
                    t.dispatchEvent(new Event('change', { bubbles: true }));
                }
                log('开关', want ? '开' : '关', '→', label.slice(0, 60));
            }
        }
        return count;
    }

    /* ------------------------------------------------------------------ *
     * 已知 CMP 专用规则（优先于通用规则）
     * reject: 拒绝/仅必要按钮；settings: 打开设置；panel: 设置面板；save: 保存按钮
     * api: 通过页面 JS API 直接拒绝（返回 true 表示成功）
     * ------------------------------------------------------------------ */
    const CMPS = [
        {
            name: 'OneTrust', detect: '#onetrust-banner-sdk, #onetrust-pc-sdk, #onetrust-consent-sdk',
            reject: '#onetrust-reject-all-handler, #onetrust-pc-sdk .ot-pc-refuse-all-handler',
            settings: '#onetrust-pc-btn-handler', panel: '#onetrust-pc-sdk',
            save: '#onetrust-pc-sdk .save-preference-btn-handler',
        },
        {
            name: 'Cookiebot', detect: '#CybotCookiebotDialog',
            reject: '#CybotCookiebotDialogBodyButtonDecline, #CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll',
            settings: '#CybotCookiebotDialogBodyLevelButtonCustomize, #CybotCookiebotDialogNavDetails', panel: '#CybotCookiebotDialog',
            save: '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowallSelection, #CybotCookiebotDialogBodyButtonAcceptSelected',
            api: () => {
                const C = PW.Cookiebot;
                if (!C || typeof C.submitCustomConsent !== 'function') return false;
                C.submitCustomConsent(ALLOW_FUNCTIONAL, false, false); // preferences, statistics, marketing
                return true;
            },
        },
        {
            name: 'Didomi', detect: '#didomi-host, #didomi-notice, .didomi-popup-container',
            reject: '#didomi-notice-disagree-button, .didomi-continue-without-agreeing, #btn-toggle-disagree, .didomi-components-button--color[aria-label*="Disagree" i]',
            settings: '#didomi-notice-learn-more-button', panel: '.didomi-popup-container',
            save: '.didomi-consent-popup-actions button[aria-label*="Save" i], .didomi-consent-popup-actions .didomi-button-highlight',
            api: () => {
                const D = PW.Didomi;
                if (!D || ALLOW_FUNCTIONAL) return false;
                if (typeof D.setUserDisagreeToAll === 'function') { D.setUserDisagreeToAll(); return true; }
                return false;
            },
        },
        {
            name: 'Usercentrics', detect: '#usercentrics-root, #usercentrics-cmp-ui, #uc-center-container',
            reject: '[data-testid="uc-deny-all-button"], #deny, .uc-deny-button',
            settings: '[data-testid="uc-more-button"], #more', panel: '#usercentrics-root, #usercentrics-cmp-ui',
            save: '[data-testid="uc-save-button"], #save',
            api: () => {
                const U = PW.UC_UI;
                if (!U || ALLOW_FUNCTIONAL || typeof U.denyAllConsents !== 'function') return false;
                if (typeof U.isConsentRequired === 'function' && U.isConsentRequired() === false) return false;
                Promise.resolve(U.denyAllConsents()).then(() => U.closeCMP && U.closeCMP());
                return true;
            },
        },
        { name: 'Quantcast', detect: '.qc-cmp2-container', reject: '.qc-cmp2-summary-buttons button[mode="secondary"]:not([aria-label*="more" i]), .qc-cmp2-buttons-desktop button[mode="secondary"]', settings: '.qc-cmp2-summary-buttons button[mode="secondary"][aria-label*="more" i]', panel: '.qc-cmp2-container', save: '.qc-cmp2-footer button[mode="primary"][aria-label*="save" i]' },
        { name: 'TrustArc', detect: '#truste-consent-track, #truste-consent-content, .truste_box_overlay', reject: '#truste-consent-required, .truste-consent-required', settings: '#truste-show-consent' },
        { name: 'Osano', detect: '.osano-cm-window', reject: '.osano-cm-denyAll, .osano-cm-deny', settings: '.osano-cm-manage', panel: '.osano-cm-info', save: '.osano-cm-save' },
        { name: 'CookieYes', detect: '.cky-consent-container, .cky-modal', reject: '.cky-btn-reject', settings: '.cky-btn-customize', panel: '.cky-modal', save: '.cky-btn-preferences' },
        { name: 'Complianz', detect: '#cmplz-cookiebanner-container, .cmplz-cookiebanner', reject: '.cmplz-btn.cmplz-deny', settings: '.cmplz-btn.cmplz-view-preferences', panel: '.cmplz-cookiebanner', save: '.cmplz-btn.cmplz-save-preferences' },
        { name: 'Klaro', detect: '.klaro .cookie-notice, .klaro .cookie-modal', reject: '.klaro .cn-decline, .klaro .cm-btn-decline', settings: '.klaro .cn-learn-more', panel: '.klaro .cookie-modal', save: '.klaro .cm-btn-accept:not(.cm-btn-accept-all)' },
        { name: 'iubenda', detect: '#iubenda-cs-banner', reject: '.iubenda-cs-reject-btn', settings: '.iubenda-cs-customize-btn' },
        { name: 'Termly', detect: '[class*="termly-styles"], #termly-code-snippet-support', reject: '[data-tid="banner-decline"], [data-tid="banner-reject"]', settings: '[data-tid="banner-manage"]' },
        { name: 'Borlabs', detect: '#BorlabsCookieBox, .brlbs-cmpnt-container', reject: '._brlbs-refuse-btn a, [data-cookie-refuse], .brlbs-btn-accept-only-essential', settings: '._brlbs-manage-btn a, [data-cookie-individual]', panel: '#BorlabsCookieBox, .brlbs-cmpnt-container', save: '[data-cookie-accept]:not([data-cookie-accept-all])' },
        { name: 'consentmanager', detect: '#cmpbox, #cmpwrapper', reject: '.cmpboxbtnno, #cmpbntnotxt, a.cmpboxbtn.cmpboxbtnno', settings: '.cmpboxbtncustom, #cmpwelcomebtncustom', save: '.cmpboxbtnsave, #cmpbtnsave' },
        { name: 'Google FC', detect: '.fc-consent-root', reject: '.fc-cta-do-not-consent, .fc-button.fc-cta-do-not-consent', settings: '.fc-cta-manage-options', panel: '.fc-consent-root', save: '.fc-confirm-choices' },
        { name: 'Axeptio', detect: '#axeptio_overlay, .axeptio_widget', reject: '#axeptio_btn_dismiss, .axeptio_btn_dismiss', settings: '#axeptio_btn_configure' },
        { name: 'CookieNotice', detect: '#cookie-notice', reject: '#cn-refuse-cookie' },
        { name: 'GDPR Cookie Compliance', detect: '#moove_gdpr_cookie_info_bar', reject: '.moove-gdpr-infobar-reject-btn', settings: '.moove-gdpr-infobar-settings-btn' },
        { name: 'CookieControl', detect: '#ccc, #ccc-notify', reject: '#ccc-reject-settings, #ccc-notify-reject, .ccc-reject-button' },
        { name: 'HubSpot', detect: '#hs-eu-cookie-confirmation', reject: '#hs-eu-decline-button' },
        { name: 'Shopify', detect: '.shopify-pc__banner', reject: '.shopify-pc__banner__btn-decline', settings: '.shopify-pc__banner__btn-manage-prefs' },
        { name: 'CookieFirst', detect: '.cookiefirst-root', reject: '[data-cookiefirst-action="reject"]', settings: '[data-cookiefirst-action="adjust"]', save: '[data-cookiefirst-action="save"]' },
        { name: 'CookieScript', detect: '#cookiescript_injected', reject: '#cookiescript_reject', settings: '#cookiescript_manage' },
        { name: 'Ketch', detect: '#lanyard_root', reject: '#ketch-banner-button-secondary, [aria-label*="reject" i]' },
        { name: 'CommandersAct', detect: '#popin_tc_privacy, #tc-privacy-wrapper', reject: '#popin_tc_privacy_button_2, #privacy-cat-modal-refuse-all' },
        { name: 'Sirdata', detect: '#sd-cmp', reject: '#sd-cmp button[class*="secondary"]' },
        { name: 'LiveRamp', detect: '#_evidon_banner, .evidon-banner', reject: '#_evidon-decline-button, .evidon-banner-declinebutton' },
        { name: 'WP GDPR (CLI)', detect: '#cookie-law-info-bar, #cliSettingsPopup', reject: '#cookie_action_close_header_reject, .cli_action_button[data-cli_action="reject"]' },
    ];

    /* ------------------------------------------------------------------ *
     * 提示条（仅顶层页面显示）
     * ------------------------------------------------------------------ */
    // 网站在同意后留下的 Cookie 设置悬浮图标（用于把提示贴在它旁边）
    const ICON_SEL = [
        '#CookiebotWidget', '#ot-sdk-btn-floating', '.ot-floating-button', '.cmplz-manage-consent', '.cky-btn-revisit-wrapper',
        '.osano-cm-widget', '#usercentrics-button', '[data-testid="uc-privacy-button"]', '.termly-display-preferences',
        '#cookiescript_badge', '.cookiefirst-root [data-cookiefirst-action="open-preferences"]', '#iubenda-cs-floating',
        '.iubenda-tp-btn', '[class*="revisit"]', '[id*="revisit"]',
    ].join(',');
    const ICON_ATTR_RE = /cookie|consent|privacy|revisit|cmp|gdpr|datenschutz|隐私|クッキー|쿠키/i;

    function findCookieIcon() {
        const vw = innerWidth, vh = innerHeight;
        const ok = el => {
            if (!isVisible(el) || !isOverlay(el)) return false;
            const r = el.getBoundingClientRect();
            return r.width <= 100 && r.height <= 100 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
        };
        let el = qsaDeep(document, ICON_SEL).find(ok);
        if (el) return el;
        // 启发式：靠近视口边缘的小型悬浮元素，属性里带 cookie/consent 等字样
        return qsaDeep(document, '[id],[class],[aria-label],[title]').find(e => {
            const a = (e.id || '') + ' ' + (typeof e.className === 'string' ? e.className : '') + ' ' + (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('title') || '');
            if (!ICON_ATTR_RE.test(a) || !ok(e)) return false;
            const r = e.getBoundingClientRect();
            return r.width >= 16 && r.height >= 16 && (r.top > vh - 220 || r.bottom < 220);
        }) || null;
    }

    // 把提示放到图标旁边；没有图标则底部居中
    function placeToast(host) {
        const icon = findCookieIcon();
        const st = host.style;
        if (!icon) {
            st.left = '50%'; st.bottom = '16px'; st.transform = 'translateX(-50%)';
            return;
        }
        const r = icon.getBoundingClientRect();
        const h = host.getBoundingClientRect();
        const gap = 10, m = 8;
        let left = r.left + r.width / 2 < innerWidth / 2 ? r.right + gap : r.left - gap - h.width; // 图标在左 → 放右侧，反之放左侧
        let top = r.top + r.height / 2 - h.height / 2;
        left = Math.max(m, Math.min(left, innerWidth - h.width - m));
        top = Math.max(m, Math.min(top, innerHeight - h.height - m));
        st.left = left + 'px'; st.top = top + 'px';
        log('提示贴在 Cookie 图标旁', icon);
    }

    let toastShown = false;
    function toast(how) {
        if (!IS_TOP) {
            try { window.top.postMessage({ __ccAuto: how }, '*'); } catch (e) { /* ignore */ }
            return;
        }
        if (toastShown) return;
        toastShown = true;
        // 稍等片刻：悬浮图标通常在弹窗关闭后才出现
        setTimeout(() => showToast(how), 1200);
    }

    function showToast(how) {
        const host = document.createElement('div');
        host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;visibility:hidden;';
        const sh = host.attachShadow({ mode: 'closed' });
        sh.innerHTML = `
            <style>
                .b{font:13px/1.45 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;color:#fff;background:rgba(30,30,32,.92);
                   padding:10px 12px;border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.25);max-width:320px;display:flex;gap:10px;align-items:center}
                button{all:unset;cursor:pointer;color:#8ec5ff;white-space:nowrap}
                button:hover{text-decoration:underline}
                .x{color:#aaa}
            </style>
            <div class="b">
                <span>🍪 已只保留必要 Cookie${ALLOW_FUNCTIONAL ? '（+功能性）' : ''}<br><small style="color:#bbb">${how}</small></span>
                ${ALLOW_FUNCTIONAL ? '' : '<button class="f" title="为本站开启功能性 Cookie，清除记录并刷新重新选择">网站异常？</button>'}
                <button class="x" title="关闭">✕</button>
            </div>`;
        const f = sh.querySelector('.f');
        if (f) f.onclick = () => reconsent(true);
        sh.querySelector('.x').onclick = () => host.remove();
        (document.body || document.documentElement).appendChild(host);
        placeToast(host);
        host.style.visibility = 'visible';
        setTimeout(() => host.remove(), 8000);
    }
    if (IS_TOP) {
        window.addEventListener('message', e => {
            if (e.data && typeof e.data === 'object' && typeof e.data.__ccAuto === 'string') toast(e.data.__ccAuto);
        });
    }

    /* ------------------------------------------------------------------ *
     * 主流程
     * ------------------------------------------------------------------ */
    let finished = false;
    let settingsClicks = 0;
    let lastSettingsAt = 0;
    let payLogged = false;
    const waitingPanel = () => Date.now() - lastSettingsAt < 3000; // 刚点过“设置”，等面板出现
    let apiTried = new Set();
    const handledSettings = new WeakSet();

    function finish(how) {
        if (finished) return;
        finished = true;
        log('完成：', how);
        toast(how);
        // 再观察几秒，处理二次确认框
        setTimeout(stop, 4000);
        setTimeout(() => { finished = false; }, 1500); // 允许处理紧随其后的二次弹窗
    }

    function q1(sel, root = document) {
        if (!sel) return null;
        return qsaDeep(root, sel).find(isVisible) || null;
    }

    // 处理设置面板：调整开关 + 保存
    function handlePanel(panel, name) {
        if (!panel || !isVisible(panel)) return false;
        if (!ALLOW_FUNCTIONAL) {
            if (rejectEach(panel, name)) return true;
            const rj = findButton(panel, REJECT_RE);
            if (rj) { click(rj); finish(`${name}：设置面板中“${textOf(rj)}”`); return true; }
        }
        const n = applyToggles(panel);
        if (!n) return false;
        const sv = findButton(panel, SAVE_RE);
        if (sv) { click(sv); finish(`${name}：已关闭可选类别并保存（${textOf(sv)}）`); return true; }
        return false;
    }

    function runCmp(c) {
        if (!qsaDeep(document, c.detect).length) return false;
        // 根节点可能是 0 尺寸的 Shadow 宿主，因此也检查其按钮/面板是否可见
        if (!q1(c.detect) && !q1(c.reject) && !q1(c.settings) && !q1(c.panel)) return false;
        // 1) 设置面板已打开
        if (c.panel) {
            const p = q1(c.panel);
            if (p && c.save) {
                const sv = q1(c.save, p);
                if (sv && (ALLOW_FUNCTIONAL || !q1(c.reject))) {
                    applyToggles(p);
                    click(sv);
                    finish(`${c.name}：已关闭可选类别并保存`);
                    return true;
                }
            }
        }
        // 2) 允许功能性时，优先走“设置”路径
        if (ALLOW_FUNCTIONAL && c.settings && settingsClicks < 2) {
            const s = q1(c.settings);
            if (s && !handledSettings.has(s)) {
                handledSettings.add(s); settingsClicks++; lastSettingsAt = Date.now();
                click(s); log(c.name, '打开设置');
                return true;
            }
        }
        // 3) 拒绝按钮
        const r = q1(c.reject);
        if (r && !(ALLOW_FUNCTIONAL && c.panel && c.save)) {
            click(r);
            finish(`${c.name}：“${textOf(r) || '拒绝'}”`);
            return true;
        }
        if (ALLOW_FUNCTIONAL && waitingPanel()) return true;
        // 4) JS API
        if (c.api && !apiTried.has(c.name)) {
            apiTried.add(c.name);
            try { if (c.api()) { finish(`${c.name}：通过 API 拒绝`); return true; } } catch (e) { log(c.name, 'API 失败', e); }
        }
        if (r) { click(r); finish(`${c.name}：“${textOf(r) || '拒绝'}”`); return true; }
        // 5) 打开设置
        if (c.settings && settingsClicks < 2) {
            const s = q1(c.settings);
            if (s && !handledSettings.has(s)) {
                handledSettings.add(s); settingsClicks++; lastSettingsAt = Date.now();
                click(s); log(c.name, '打开设置');
                return true;
            }
        }
        return false;
    }

    // 通用：找出“像 Cookie 弹窗”的容器
    const CONTAINER_ATTR_RE = /cookie|consent|gdpr|ccpa|cmp|privacy|tracking|banner|notice|onetrust|didomi|usercentrics|truste|cky|cmplz|klaro|iubenda|osano|axeptio|borlabs|sp_message|qc-cmp|fc-consent/i;

    // 是否浮层：自身或祖先为 fixed/sticky 定位，或是对话框
    function isOverlay(el) {
        let n = el;
        for (let i = 0; n && n.nodeType === 1 && i < 30; i++) {
            if (n === document.body || n === document.documentElement) return false;
            const role = n.getAttribute('role') || '';
            if (n.tagName === 'DIALOG' || /^(dialog|alertdialog)$/.test(role) || n.getAttribute('aria-modal') === 'true') return true;
            const p = getComputedStyle(n).position;
            if (p === 'fixed' || p === 'sticky') return true;
            n = n.parentElement || (n.getRootNode && n.getRootNode().host) || null;
        }
        return false;
    }

    function findContainers() {
        const set = new Set();
        const sel = '[id],[class],[role="dialog"],[role="alertdialog"],[aria-modal="true"],dialog';
        const nodes = qsaDeep(document, sel);
        for (const el of nodes) {
            if (el === document.body || el === document.documentElement) continue;
            const attr = (el.id || '') + ' ' + (typeof el.className === 'string' ? el.className : '') + ' ' + (el.getAttribute('aria-label') || '');
            const isDialog = /^(dialog|alertdialog)$/.test(el.getAttribute('role') || '') || el.getAttribute('aria-modal') === 'true' || el.tagName === 'DIALOG';
            if (!isDialog && !CONTAINER_ATTR_RE.test(attr)) continue;
            set.add(el);
        }
        // 固定定位的浮层（无特征 class 的横幅）
        const walk = (n, d) => {
            for (const c of n.children) {
                const p = getComputedStyle(c).position;
                if (p === 'fixed' || p === 'sticky') set.add(c);
                else if (d < 3) walk(c, d + 1);
            }
        };
        if (document.body) walk(document.body, 0);

        const out = [];
        for (const el of set) {
            if (!isVisible(el)) continue;
            if (IS_TOP && !isOverlay(el)) continue; // 页面正文/页脚里的“Cookie 设置”链接不算
            let txt = el.innerText || '';
            if (txt.length < 20 || !COOKIE_WORDS.test(txt)) txt = deepText(el) || txt;
            if (txt.length < 20 || txt.length > 20000) continue;
            if (!COOKIE_WORDS.test(txt) && !COOKIE_WORDS.test(el.id + ' ' + el.className)) continue;
            out.push(el);
        }
        // 内层（文本少）的优先
        return out.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
    }

    function runGeneric() {
        let containers = findContainers();
        // iframe 型同意页（Sourcepoint、TrustArc 等）：整个文档即弹窗
        if (!IS_TOP && document.body) {
            const txt = document.body.innerText || '';
            if (COOKIE_WORDS.test(txt) && txt.length < 20000) containers.push(document.body);
        }
        // 付费或同意：没有真正的拒绝按钮、只有“订阅”时跳过，交给用户
        if (payLogged || containers.some(c => !findButton(c, REJECT_RE) && findButton(c, PAY_RE, { exclude: null }))) {
            if (!payLogged) { payLogged = true; log('检测到“付费或同意”弹窗，未自动处理'); }
            return false;
        }

        // 1) 已打开的设置面板（含可调开关）
        for (const c of containers) {
            const hasToggles = qsaDeep(c, TOGGLE_SEL).some(t => !toggleDisabled(t));
            if (hasToggles && (findButton(c, SAVE_RE) || (!ALLOW_FUNCTIONAL && findButton(c, REJECT_RE)))) {
                if (ALLOW_FUNCTIONAL || !findButton(c, REJECT_RE)) {
                    if (handlePanel(c, '通用')) return true;
                }
            }
        }
        // 2) 允许功能性：优先打开设置
        if (ALLOW_FUNCTIONAL && settingsClicks < 2) {
            for (const c of containers) {
                const s = findButton(c, SETTINGS_RE);
                if (s && !handledSettings.has(s)) {
                    handledSettings.add(s); settingsClicks++; lastSettingsAt = Date.now();
                    click(s); log('通用：打开设置', textOf(s));
                    return true;
                }
            }
        }
        if (ALLOW_FUNCTIONAL && waitingPanel()) return true;
        // 3) 拒绝 / 仅必要
        for (const c of containers) {
            if (rejectEach(c, '通用')) return true;
            const r = findButton(c, REJECT_RE);
            if (r) { click(r); finish(`通用：“${textOf(r)}”`); return true; }
        }
        // 4) 没有拒绝按钮 → 打开设置
        if (settingsClicks < 2) {
            for (const c of containers) {
                const s = findButton(c, SETTINGS_RE);
                if (s && !handledSettings.has(s)) {
                    handledSettings.add(s); settingsClicks++; lastSettingsAt = Date.now();
                    click(s); log('通用：打开设置', textOf(s));
                    return true;
                }
            }
        }
        // 5) 设置面板（无拒绝按钮时）
        for (const c of containers) if (handlePanel(c, '通用')) return true;
        return false;
    }

    function scan() {
        if (finished) return;
        try {
            for (const c of CMPS) if (runCmp(c)) return;
            runGeneric();
        } catch (e) {
            log('出错', e);
        }
    }

    /* ------------------------------------------------------------------ *
     * 调度：DOM 变化时节流扫描，最多持续 60 秒
     * ------------------------------------------------------------------ */
    let timer = null, mo = null, stopped = false;
    const schedule = () => {
        if (stopped || timer) return;
        timer = setTimeout(() => { timer = null; scan(); }, 600);
    };
    function stop() {
        stopped = true;
        if (mo) mo.disconnect();
        clearTimeout(timer);
    }

    mo = new MutationObserver(schedule);
    mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'open'] });
    schedule();
    [1000, 2500, 5000].forEach(t => setTimeout(schedule, t));
    setTimeout(stop, 60000);
})();
