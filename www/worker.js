// www.luch.dev moves to the bare domain, path and query kept.
export default {
  fetch(request) {
    const { pathname, search } = new URL(request.url)
    return Response.redirect(`https://luch.dev${pathname}${search}`, 301)
  },
}
