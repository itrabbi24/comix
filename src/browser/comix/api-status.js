/* HTTP status codes in plain words (Comix API Studio + Network inspector).
 * Developed by rotexit (rotexit.com) */
"use strict";

var ComixStatus = {
  codes: {
    100: ["Continue", "The server got the first part; send the rest."],
    101: ["Switching Protocols", "The connection is changing protocol, e.g. to WebSocket."],
    200: ["OK", "Everything worked. The answer is in the body."],
    201: ["Created", "A new item was made. Its address is often in the Location header."],
    202: ["Accepted", "The server took the job and will finish it later."],
    204: ["No Content", "It worked, but there is nothing to send back."],
    206: ["Partial Content", "Only the asked part of the file was sent (used by downloads and video)."],
    301: ["Moved Permanently", "This address moved for good. Use the new one in Location."],
    302: ["Found", "Temporarily somewhere else — see the Location header."],
    303: ["See Other", "Go and GET the address in Location (common after a form POST)."],
    304: ["Not Modified", "Your saved copy is still fresh, so no body was sent."],
    307: ["Temporary Redirect", "Try the Location address with the same method and body."],
    308: ["Permanent Redirect", "Moved for good; keep the same method and body."],
    400: ["Bad Request", "The server could not understand the request. Check the body, JSON and parameters."],
    401: ["Unauthorized", "You are not logged in or the token is missing or wrong. Check Auth."],
    403: ["Forbidden", "You are logged in but not allowed to do this."],
    404: ["Not Found", "Nothing at this address. Check the path and the ID."],
    405: ["Method Not Allowed", "This address does not take this method (e.g. POST where only GET works)."],
    406: ["Not Acceptable", "The server can't send what the Accept header asks for."],
    408: ["Request Timeout", "The server waited too long for the request."],
    409: ["Conflict", "It clashes with the current state, e.g. the item already exists."],
    410: ["Gone", "It used to be here and was removed for good."],
    413: ["Payload Too Large", "The body or upload is bigger than the server allows."],
    415: ["Unsupported Media Type", "The server doesn't take this Content-Type. Try JSON or Form."],
    418: ["I'm a teapot", "A joke code — the server refuses to brew coffee."],
    422: ["Unprocessable Content", "The data is well formed but fails validation. Look at the error list in the body."],
    429: ["Too Many Requests", "Slow down — you hit the rate limit. See Retry-After."],
    500: ["Internal Server Error", "The server crashed while handling this. Check the server logs."],
    501: ["Not Implemented", "The server doesn't support this yet."],
    502: ["Bad Gateway", "A proxy got a bad answer from the server behind it (is the app running?)."],
    503: ["Service Unavailable", "The server is down or overloaded. Try again soon."],
    504: ["Gateway Timeout", "A proxy waited too long for the server behind it."],
  },
  groups: { 1: "Info", 2: "Success", 3: "Redirect", 4: "Client error", 5: "Server error" },
  /** -> { name, text, group, kind } kind: ok | info | warn | bad */
  explain(code) {
    const c = this.codes[code];
    const g = Math.floor(code / 100);
    const kind = g === 2 ? "ok" : g === 3 ? "info" : g === 1 ? "info" : "bad";
    return {
      name: c ? c[0] : this.groups[g] || "Unknown",
      text: c ? c[1] : g === 4 ? "Something is wrong with the request." : g === 5 ? "Something went wrong on the server." : "",
      group: this.groups[g] || "",
      kind,
    };
  },
};
