// Runs only for videos (see run_worker_first in wrangler.jsonc). Static assets
// answer a Range request with the whole file, and Safari won't play video so.
export default {
  async fetch(request, env) {
    const asked = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '')
    const whole = await env.ASSETS.fetch(request)
    if (whole.status !== 200) return whole

    const headers = new Headers(whole.headers)
    headers.set('accept-ranges', 'bytes')
    if (!asked || (!asked[1] && !asked[2]) || request.method !== 'GET') return new Response(whole.body, { headers })

    const bytes = await whole.arrayBuffer()
    const size = bytes.byteLength
    const [, from, to] = asked
    const start = from ? Number(from) : Math.max(0, size - Number(to)) // "-500" is the last 500
    const end = from && to ? Math.min(Number(to), size - 1) : size - 1
    if (start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } })

    headers.set('content-range', `bytes ${start}-${end}/${size}`)
    headers.set('content-length', String(end - start + 1))
    return new Response(bytes.slice(start, end + 1), { status: 206, headers })
  },
}
