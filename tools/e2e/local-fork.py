"""End-to-end test of the HALFSEC app against a local fork of Tempo testnet, in a real browser.

Every step sends real transactions to the HALFSEC contracts on the fork through a stand-in browser wallet that
forwards to anvil (started with --auto-impersonate, so no private key is involved).

Setup (see the contracts repo README for the deploy step):
  anvil --network tempo --fork-url https://rpc.moderato.tempo.xyz --chain-id 31337 --auto-impersonate
  forge script script/DeployTestnetWithDemo.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --unlocked --sender <addr>
  cp deployments/31337.json <app repo>/app/deployments/31337.json
  python3 -m http.server 5173 --directory app
  fund two addresses with test pathUSD on the fork, then:
  HALFSEC_INVESTOR=0x... HALFSEC_ISSUER=0x... python3 tools/e2e/local-fork.py [investor] [recovery] [issuer]
With no names, all three scenarios run in that order. `recovery` makes the fork's RPC fail on purpose and checks that
the app comes back by itself.
Optional: HALFSEC_APP (default http://127.0.0.1:5173/?net=local), HTTPS_PROXY for the document check, SHOTS=<dir> for screenshots.
"""
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

APP = os.environ.get('HALFSEC_APP', 'http://127.0.0.1:5173/?net=local')
RPC = os.environ.get('HALFSEC_RPC', 'http://127.0.0.1:8545')
SHOTS = os.environ.get('SHOTS')
MULTICALL3 = '0xca11bde05977b3631167028862be2a173976ca11'  # every contract read the app batches goes through it
WALLET = """
(() => {
  const ACCOUNT = '%s', RPC = '%s';
  let id = 0;
  const rpc = async (method, params) => {
    const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params: params || [] }) });
    const j = await r.json();
    if (j.error) { const e = new Error(j.error.message); e.code = j.error.code; e.data = j.error.data; throw e; }
    return j.result;
  };
  window.ethereum = {
    async request({ method, params }) {
      if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [ACCOUNT];
      if (method === 'eth_chainId') return '0x7a69';
      if (method === 'wallet_switchEthereumChain' || method === 'wallet_addEthereumChain') return null;
      return rpc(method, params);
    },
    on() {}, removeListener() {},
  };
})();
"""
errors = []

def browser(p, account, sink=errors):
    proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    b = p.chromium.launch(proxy={'server': proxy, 'bypass': '127.0.0.1,localhost'} if proxy else None)
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    ctx.add_init_script(WALLET % (account, RPC))
    page = ctx.new_page()
    page.on('console', lambda m: sink.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: sink.append(str(e)))
    return b, page

def shot(page, name):
    if SHOTS: page.screenshot(path=os.path.join(SHOTS, name + '.png'), full_page=True)

def last_toast(page):
    t = page.locator('.toast').all()
    return t[-1].inner_text() if t else ''

def investor(page):
    page.goto(APP)
    page.wait_for_function("() => document.querySelector('#hero-note')?.textContent.includes('Read from')", timeout=30000)
    time.sleep(1)
    assert page.locator('#plist-body .prow').count() >= 7, 'the board lists the offerings and pools'
    assert page.locator('#feed li').count() > 0, 'the feed shows on-chain activity'
    shot(page, 'home')
    page.click('#wallet-btn'); page.wait_for_function("() => document.querySelector('#wallet-btn').textContent.includes('…')")
    page.goto(APP + '#/asset/1'); time.sleep(3)
    if page.locator('#v-go').count():
        page.click('#v-go'); page.wait_for_selector('#rwa-amt', timeout=30000)
    if page.locator('[data-act="cancel"]').count():
        page.click('[data-act="cancel"]'); page.wait_for_selector('[data-act="cancel"]', state='detached', timeout=60000)
    before = page.locator('.raise .num').first.inner_text()
    page.fill('#rwa-amt', '750'); page.click('#rwa-buy'); page.wait_for_selector('.receipt', timeout=60000); time.sleep(1)
    after = page.locator('.raise .num').first.inner_text()
    assert before != after, f'the raise moved after investing ({before} -> {after})'
    print('invested:', last_toast(page), '|', before, '->', after)
    shot(page, 'asset')
    page.goto(APP + '#/pool/' + page.evaluate("async () => (await import('./js/chain.js')).state.pools[0].address")); time.sleep(3)
    if not page.locator('[data-pact]').count():
        page.fill('#pool-amt', '2500'); page.click('#pool-fund'); page.wait_for_selector('[data-pact="request"]', timeout=60000)
        print('lent:', last_toast(page))
    if page.locator('[data-pact="request"]').count():
        page.click('[data-pact="request"]'); page.wait_for_selector('[data-pact="process"]', timeout=60000)
    page.click('[data-pact="process"]'); page.wait_for_selector('[data-pact="claim"]', timeout=60000)
    page.click('[data-pact="claim"]'); page.wait_for_selector('[data-pact="claim"]', state='detached', timeout=60000)
    print('withdrew:', last_toast(page))
    page.goto(APP + '#/me'); time.sleep(3)
    assert page.locator('.rtext').count() > 0, 'the portfolio lists receipts'
    shot(page, 'portfolio')

def issuer(page):
    page.goto(APP + '#/launch'); time.sleep(3)
    page.click('#wallet-btn'); time.sleep(2)
    if page.locator('#b-name').count():
        page.fill('#b-name', 'Riverside Supply LLC'); page.click('#b-go')
    page.wait_for_selector('#lgo', timeout=30000)
    tick = 'RIV' + str(int(time.time()) % 100000)
    for k, v in {'name': 'Riverside Invoices ' + tick[3:], 'symbol': tick, 'price': '1', 'yield': '10.5', 'cap': '120000', 'soft': '20000', 'min': '100', 'days': '21', 'maturity': '2030-06-30',
                 'docsURI': 'https://github.com/Army161/halfsec-tempo-launchpad/blob/design-program/docs/demo/DEMO_TERMS.md'}.items():
        page.fill('#f-' + k, v)
    page.set_input_files('#f-docFile', os.path.join(os.path.dirname(__file__), '../../docs/demo/DEMO_TERMS.md'))
    page.click('#lgo'); page.wait_for_selector('.launched', timeout=60000)
    page.click('.launched .btn-acc'); time.sleep(3)
    assert tick in page.locator('.token-head').inner_text(), 'the new offering page opens'
    print('launched:', page.locator('.token-head h1').inner_text(), '| documents:', page.locator('.doccheck').first.inner_text())
    shot(page, 'launched')

def fail_reads(page, fault):
    # While fault['on'], every batched contract read gets a 503, as when the RPC has a bad minute; all else goes through.
    def handle(route):
        req = route.request
        if fault['on'] and req.method == 'POST':
            try:
                body = json.loads(req.post_data or '{}')
            except ValueError:
                body = {}
            if body.get('method') == 'eth_call' and str(body['params'][0].get('to', '')).lower() == MULTICALL3:
                fault['failed'] += 1
                return route.fulfill(status=503, headers={'access-control-allow-origin': '*', 'content-type': 'text/plain'}, body='e2e: injected RPC failure')
        route.continue_()
    page.route(lambda url: url.startswith(RPC), handle)

def recovery(page, fault):
    # Waits use page.wait_for_*, never time.sleep: routed requests are only answered while Playwright has control.
    fault['on'] = True
    page.goto(APP)
    page.wait_for_function("() => document.querySelector('#hero-note')?.textContent.includes('Offline')", timeout=30000)
    fault['on'] = False
    page.wait_for_function("() => document.querySelector('#hero-note')?.textContent.includes('Read from')", timeout=30000)
    print('first load: came back by itself after', fault['failed'], 'failed reads')
    page.click('#wallet-btn'); page.wait_for_function("() => document.querySelector('#wallet-btn').textContent.includes('…')")
    page.goto(APP + '#/asset/1'); page.wait_for_timeout(3000)
    if page.locator('#v-go').count():
        page.click('#v-go'); page.wait_for_selector('#rwa-amt', timeout=30000)
    before = page.locator('.raise .num').first.inner_text()
    fault['on'] = True
    failed = fault['failed']
    page.fill('#rwa-amt', '750'); page.click('#rwa-buy'); page.wait_for_selector('.receipt', timeout=60000)
    page.wait_for_timeout(3000)
    during = page.locator('.raise .num').first.inner_text()
    assert fault['failed'] > failed and during == before, f'the re-read after investing should have failed ({fault["failed"] - failed} failed reads, {before} -> {during})'
    fault['on'] = False  # no new event will arrive: anvil makes blocks only for transactions
    page.wait_for_function("b => document.querySelector('.raise .num')?.textContent !== b", arg=before, timeout=15000)
    print('failed re-read after investing: retried,', before, '->', page.locator('.raise .num').first.inner_text())

with sync_playwright() as p:
    for name in sys.argv[1:] or ['investor', 'recovery', 'issuer']:
        if name == 'recovery':
            fault, expected = {'on': False, 'failed': 0}, []
            b, page = browser(p, os.environ['HALFSEC_INVESTOR'], expected)
            fail_reads(page, fault)
            recovery(page, fault)
            errors.extend(e for e in expected if not re.search(r'503|Failed to load resource|HTTP request failed', e))
        else:
            b, page = browser(p, os.environ['HALFSEC_ISSUER' if name == 'issuer' else 'HALFSEC_INVESTOR'])
            {'investor': investor, 'issuer': issuer}[name](page)
        b.close()
print('console errors:', len(errors))
for e in errors[:10]: print('  ', e[:300])
sys.exit(1 if errors else 0)
