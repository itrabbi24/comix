/* Comix Bangla phonetic typing — content side (JSWindowActorChild "ComixType", roadmap 71).
 * Developed by rotexit (rotexit.com)
 * When comix.bangla.typing is on, the English-letter word before the caret is turned into
 * Bangla when you type a space, Enter, Tab or punctuation ("." becomes "।").
 * Works in text boxes, text areas and rich editors (contenteditable). Ctrl+Alt+B turns it on/off.
 * Uses execCommand("insertText"), so the page sees a normal edit and Ctrl+Z undoes it. */

import { convertText } from "chrome://browser/content/comix/ComixPhonetic.sys.mjs";

const BOUNDARY = new Set([" ", "Enter", "Tab", ",", ".", "?", "!", ";", ")", "]", "}", "\"", "'"]);
const TEXT_TYPES = new Set(["text", "search", ""]);
const WORD = /[A-Za-z0-9`^:]+$/;

export class ComixTypeChild extends JSWindowActorChild {
  handleEvent(e) {
    // v1.6: this actor also does clipboard history (roadmap 21) and mouse gestures (roadmap 49)
    switch (e.type) {
      case "copy": case "cut": return this._copied();
      case "mousedown": return this._gestureStart(e);
      case "mouseup": return this._gestureEnd(e);
      case "contextmenu": if (this._gestureDone) { this._gestureDone = false; e.preventDefault(); e.stopPropagation(); } return;
    }
    if (e.type !== "keydown" || e.defaultPrevented) return;
    if (e.ctrlKey && e.altKey && !e.shiftKey && e.code === "KeyB") {
      e.preventDefault();
      this.sendAsyncMessage("ComixType:toggle");
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || !BOUNDARY.has(e.key)) return;
    if (!Services.prefs.getBoolPref("comix.bangla.typing", false)) return;
    const el = e.composedTarget || e.target;
    if (this._convertBeforeCaret(el) && e.key === "." && !e.shiftKey) {
      // Bangla full stop (dari)
      e.preventDefault();
      this.document.execCommand("insertText", false, "।");
    }
  }

  /* ---------- Clipboard history (roadmap 21) ----------
   * Remembers text you copy on web pages (not from password fields) for this session only,
   * so Ctrl+K → "Clipboard" can copy it again. Nothing is saved to disk. */
  _copied() {
    if (!Services.prefs.getBoolPref("comix.clipboard.history", true)) return;
    const doc = this.document, el = doc.activeElement;
    let text = "";
    if (el && (el.localName === "textarea" || el.localName === "input")) {
      if (el.type === "password") return;
      try { text = el.value.slice(el.selectionStart, el.selectionEnd); } catch {}
    } else {
      text = this.contentWindow.getSelection()?.toString() || "";
    }
    text = text.trim();
    if (text && text.length < 20000) this.sendAsyncMessage("ComixType:copied", { text, host: doc.location?.host || "" });
  }

  /* ---------- Mouse gestures (roadmap 49) ----------
   * Hold the right button and move: ← back, → forward, ↑ new tab, ↓ reload. Off by default. */
  _gestureStart(e) {
    if (e.button !== 2 || !Services.prefs.getBoolPref("comix.gestures.enabled", false)) { this._g = null; return; }
    this._g = { x: e.screenX, y: e.screenY };
    this._gestureDone = false;
  }
  _gestureEnd(e) {
    const g = this._g;
    this._g = null;
    if (!g || e.button !== 2) return;
    const dx = e.screenX - g.x, dy = e.screenY - g.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 50) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
    this._gestureDone = true; // the context menu that follows is swallowed
    this.sendAsyncMessage("ComixType:gesture", { dir });
  }

  _convertBeforeCaret(el) {
    const doc = this.document;
    if (!el) return false;
    const isField = (el.localName === "input" && TEXT_TYPES.has((el.getAttribute("type") || "").toLowerCase())) || el.localName === "textarea";
    if (isField) {
      if (el.readOnly || el.disabled) return false;
      const pos = el.selectionStart;
      if (pos == null || pos !== el.selectionEnd) return false;
      const word = WORD.exec(el.value.slice(0, pos))?.[0];
      if (!word) return false;
      const bn = convertText(word);
      if (bn === word) return false;
      el.setSelectionRange(pos - word.length, pos);
      doc.execCommand("insertText", false, bn);
      return true;
    }
    if (!el.isContentEditable) return false;
    const sel = this.contentWindow.getSelection();
    if (!sel?.isCollapsed || sel.anchorNode?.nodeType !== 3) return false;
    const node = sel.anchorNode, off = sel.anchorOffset;
    const word = WORD.exec(node.data.slice(0, off))?.[0];
    if (!word) return false;
    const bn = convertText(word);
    if (bn === word) return false;
    const range = doc.createRange();
    range.setStart(node, off - word.length);
    range.setEnd(node, off);
    sel.removeAllRanges();
    sel.addRange(range);
    doc.execCommand("insertText", false, bn);
    return true;
  }
}
