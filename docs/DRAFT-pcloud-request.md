# A message to pCloud's developers (draft)

Drafted 26 Dec 2026 for kr37, who asked (TODO.md, Inbox): "What message
could I give to pCloud developers asking them to fix their service so that
we could use it?" The facts are from the test page's two runs
(docs/history/1.x.md, "1 Nov 2026 · pCloud"). Edit freely before sending.

---

**Subject:** Reading files from a web app: getfilelink refuses our page

Hello,

I make PujaPlayer (pujaplayer.com), a free music player used at meditation
centers. A center keeps one shared library of recordings in cloud storage
it owns, and each of its devices syncs with it. Today that storage is
Google Drive. Several of us already use pCloud, and I would like to offer
it too. PujaPlayer runs as a web page in the browser, and as an app on
Mac, Windows, Linux, iOS and Android.

My API app was approved on 1 November 2026. From a web page, most of what
I need works well: signing in with OAuth, listing a folder, `uploadfile`
(30 MB at 3.4 MB/s), and `renameifexists` for two devices saving at once.

What does not work is reading a file back:

- `getfilelink` answers "Invalid link referer" to a request from our page,
  with or without a Referer header. Your documentation says it "can't be
  used from web applications. Referrer is restricted to pcloud.com".
- `gettextfile` answers "Log in required" to the same OAuth token.
- A link is tied to the IP address that asked for it, so our server cannot
  ask on the page's behalf.

So a web app can put files into pCloud but can never get them out, which
rules out syncing.

Could you allow one of these?

1. `getfilelink` for an approved OAuth app, when the request comes from
   the origin of that app's registered redirect address, with the content
   servers answering cross-origin requests (CORS) from that origin.
2. Or a method that returns a file's bytes directly to a request carrying
   the OAuth token, with CORS and byte ranges. Google Drive's
   `files.get?alt=media` works this way, and it is what we use there.

One smaller question: are resumable uploads (`upload_create`,
`upload_write`, `upload_info`) meant to work with OAuth tokens?
`upload_info` answered HTTP 400 with an HTML page.

I can test anything you would like tried, and share the test page.

Thank you,
kr37
