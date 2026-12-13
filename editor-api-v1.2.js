/**
 * EditorAPI for HTML browsers (v1.2)
 * Started September 2026; Finished December 13, 2026 5:31:52PM EST
 *
 * The EditorAPI is designed to provide a basic editor that covers multiple programming languages with a large set of features that many editors lack. Use along with editor-api-stylesheet.css and this template for HTML:
 * 
 <div
	class="henry-text-editor"
	data-language="python"
	data-project-name="Blank Project"
	data-project-id="blank_project"
>
	<div class="henry-editor-header">
		<div class="editor-title">
			<h3>
				Blank Project <span id="edit_name">(edit)</span>
			</h3>
		</div>
		<div class="henry-meta">
			<h6>No metadata here! Go save the project first.</h6>
		</div>
	</div>
	<div class="henry-editor-body">
		<div class="editor-lines"></div>
		<div class="editor-body">
			<textarea class="henry-editor-content"></textarea>
			<div class="henry-editor-overlay"></div>
		</div>
	</div>
</div>;

*/

// For Khan Academy Support!
if (!window.EditorAPI) {
	window.EditorAPI = class {
		// Fix 'em up.
		constructor(editor) {
			// The Editor. If not specified, we'll try and find one.
			this.editor = editor || document.querySelector(".henry-text-editor");
			if (!this.editor || !(this.editor instanceof Element) || !this.editor?.classList.contains("henry-text-editor")) throw new TypeError("Cannot set properties of null (setting 'editor')");
			// Remove spellcheck
			this.editor.querySelector(".henry-editor-content").spellcheck = false;

			// The abortion controller.
			this._setupController = null;
		}

		// Checks if HTML is within a tag that uses a different language, such as JavaScript or CSS.
		static isInsideRawTextTag(source, position, tagNames = null) {
			// Tags whose languages aren't HTML.
			const allRawTextTags = [
				"style",
				"sass-style",
				"style-sass",
				"script",
				"sass-script",
			];

			// Get all of them relative tags!
			const relevantTags = new Set(tagNames || allRawTextTags);
			const tagPattern =
				/<\s*(\/?)\s*(script|sass-script|style|sass-style|style-sass)\b[^>]*>/gi;

			// Open tags list and text before caret
			const openTags = [];
			const textBeforeCaret = source.slice(0, position);
			let match;

			// Loop through all matches of the tag pattern in the text before the caret.
			while ((match = tagPattern.exec(textBeforeCaret)) !== null) {
				const isClosingTag = match[1] === "/";
				const tagName = match[2].toLowerCase();

				if (!relevantTags.has(tagName)) continue;

				if (isClosingTag) {
					const openIndex = openTags.lastIndexOf(tagName);
					if (openIndex !== -1) openTags.splice(openIndex);
				} else if (!/\/\s*>$/.test(match[0])) {
					openTags.push(tagName);
				}
			}

			// Return true if there are any unmatched opening tags, indicating that the caret is inside a raw-text tag.
			return openTags.length > 0;
		}

		// Finds the matching opening and closing HTML tags at a given position in the source code.
		static findMatchingHTMLTags(source, position) {
			const voidTags = new Set([
				"area",
				"base",
				"br",
				"col",
				"embed",
				"hr",
				"img",
				"input",
				"link",
				"meta",
				"param",
				"source",
				"track",
				"wbr",
			]);

			const rawTextTags = new Set([
				"script",
				"style",
				"sass-style",
				"style-sass",
				"sass-script",
			]);

			// Complete tags only; comments and doctypes are recognized so their
			// contents won't be mistaken for tags.
			const tokenPattern =
				/<!--[\s\S]*?-->|<!DOCTYPE\b[^>]*>|<\/?[A-Za-z][A-Za-z0-9:-]*(?:\s+(?:"[^"]*"|'[^']*'|[^"'<>])*)?\s*\/?>/gi;

			const stack = [];
			const tags = [];
			let rawTextTag = null;
			let match;

			while ((match = tokenPattern.exec(source)) !== null) {
				const text = match[0];

				// Ignore comments and doctypes.
				if (text.startsWith("<!--") || /^<!DOCTYPE\b/i.test(text)) {
					continue;
				}

				const parsed = text.match(
					/^<\s*(\/?)\s*([A-Za-z][A-Za-z0-9:-]*)(?=[\s/>])/i,
				);

				if (!parsed) continue;

				const isClosing = parsed[1] === "/";
				const name = parsed[2].toLowerCase();

				// Inside raw-text content, ignore tag-looking text. Only recognize
				// the matching raw-text closing tag.
				if (rawTextTag && !(isClosing && name === rawTextTag)) {
					continue;
				}

				const tag = {
					start: match.index,
					end: match.index + text.length,
					name,
					isClosing,
					pair: null,
				};

				tags.push(tag);

				if (voidTags.has(name)) {
					continue;
				}

				if (isClosing) {
					// Pair with the nearest unmatched opening tag of the same name.
					let openingIndex = -1;

					for (let i = stack.length - 1; i >= 0; i--) {
						if (stack[i].name === name) {
							openingIndex = i;
							break;
						}
					}

					if (openingIndex !== -1) {
						const opening = stack[openingIndex];

						// Discard any unmatched nested tags above this opener.
						stack.splice(openingIndex, 1);

						const pair = { opening, closing: tag };
						opening.pair = pair;
						tag.pair = pair;
					}

					if (name === rawTextTag) {
						rawTextTag = null;
					}

					continue;
				}

				// Self-closing tags are not paired.
				if (/\/\s*>$/.test(text)) {
					continue;
				}

				stack.push(tag);

				if (rawTextTags.has(name)) {
					rawTextTag = name;
				}
			}

			const tagAtCaret = tags.find(
				(tag) => position >= tag.start && position < tag.end,
			);

			return tagAtCaret?.pair ?? null;
		}

		// Scans for errors in HTML tags, such as unmatched opening or closing tags.
		static findHTMLTagErrors(source) {
			// Tags that don't need to be closed.
			const voidTags = new Set([
				"area",
				"base",
				"br",
				"col",
				"embed",
				"hr",
				"img",
				"input",
				"link",
				"meta",
				"param",
				"source",
				"track",
				"wbr",
			]);

			// Tags that lack HTML content, such as <script>, <style>, <sass-style> and <style-sass>. Their contents are treated as raw text, so any tag-like text inside them is ignored.
			const rawTextTags = new Set([
				"script",
				"style",
				"sass-style",
				"style-sass",
				"sass-script",
			]);

			// RegExp to match complete HTML tags, comments, and doctypes. Comments and doctypes are recognized so their contents won't be mistaken for tags.
			const tokenPattern =
				/<!--[\s\S]*?-->|<!DOCTYPE\b[^>]*>|<\/?[A-Za-z][A-Za-z0-9:-]*(?:\s+(?:"[^"]*"|'[^']*'|[^"'<>])*)?\s*\/?>/gi;

			const stack = [];
			const errorStarts = new Set();
			let rawTextTag = null;
			let match;

			// Scan for matches; comments and doctypes are ignored.
			while ((match = tokenPattern.exec(source)) !== null) {
				const text = match[0];

				// Comments and doctypes aren't regular tags.
				if (text.startsWith("<!--") || /^<!DOCTYPE\b/i.test(text)) {
					continue;
				}

				const parsed = text.match(
					/^<\s*(\/?)\s*([A-Za-z][A-Za-z0-9:-]*)\b/i,
				);

				if (!parsed) continue;

				const isClosing = parsed[1] === "/";
				const name = parsed[2].toLowerCase();
				const tag = {
					start: match.index,
					name,
				};

				// While inside script/style content, ignore tag-like text unless it is the closing tag for that raw-text element.
				if (rawTextTag && !(isClosing && name === rawTextTag)) {
					continue;
				}

				if (isClosing) {
					let openingIndex = -1;

					for (let i = stack.length - 1; i >= 0; i--) {
						if (stack[i].name === name) {
							openingIndex = i;
							break;
						}
					}

					// There is no unmatched opener for this closing tag.
					if (openingIndex === -1) {
						errorStarts.add(tag.start);
					} else {
						// Any unmatched nested openers above this one are errors.
						for (let i = openingIndex + 1; i < stack.length; i++) {
							errorStarts.add(stack[i].start);
						}

						// Consume the matched opener and anything nested inside it.
						stack.length = openingIndex;
					}

					if (name === rawTextTag) {
						rawTextTag = null;
					}

					continue;
				}

				// Void and explicitly self-closing tags don't need closing partners.
				if (voidTags.has(name) || /\/\s*>$/.test(text)) {
					continue;
				}

				stack.push(tag);

				if (rawTextTags.has(name)) {
					rawTextTag = name;
				}
			}

			// Open tags still on the stack have no matching close tag.
			for (const tag of stack) {
				errorStarts.add(tag.start);
			}

			return errorStarts;
		}

		// Returns an array of the lines that are currently selected in a textarea, along with their indices.
		static returnSelectedLines(ta) {
			// Important values of the textarea.
			let text = ta.value;
			let start = ta.selectionStart;
			let end = ta.selectionEnd;

			// The selected lines.
			let selectedLines = [];

			// Do nothing if no selection
			if (start === end) {
				return { lines: selectedLines };
			}

			// Split the text into lines and find the indices of the first and last selected lines.
			var lines = text.split("\n");
			var firstLineIndex = text.slice(0, start).split("\n").length - 1;
			var lastLineIndex = text.slice(0, end - 1).split("\n").length - 1;

			// Loop through those lines
			for (let index = firstLineIndex; index <= lastLineIndex; index++) {
				selectedLines.push({
					index,
					text: lines[index].replace(/\r$/, ""),
				});
			}

			// Return the selected lines
			return { lines: selectedLines };
		}

		// Find the lines around a range.
		static findLinesAroundRange = (startIndex, endIndex, ta) => {
			let text = ta.value;
			let lines = text.match(/[^\n]*\n|[^\n]+$/g) || [""];

			// Include the empty final line when the text ends with a newline.
			if (text.endsWith("\n")) lines.push("");

			// Return values.
			return {
				before: lines.slice(0, startIndex),
				after: lines.slice(endIndex + 1),
			};
		};

		// Checks to see if we're in a special comment.
		static isInsideSpecialComment = (source, index) => {
			{
				// Current state is null for now!
				let state = null;

				// Loop through the text before the caret.
				for (let i = 0; i < index; i++) {
					let char = source[i];
					let next = source[i + 1];

					if (state === "//") {
						if (char === "\n") state = null;
					} else if (state === "/*" || state === "/**") {
						if (char === "*" && next === "/") {
							state = null;
							i++;
						}
					} else if (state) {
						if (char === "\\") {
							i++; // Skip an escaped character
						} else if (char === state) {
							state = null;
						}
					} else if (char === "/" && next === "/") {
						state = "//";
						i++;
					} else if (char === "/" && next === "*") {
						state = source[i + 2] === "*" ? "/**" : "/*";
						i++;
					} else if (char === '"' || char === "'" || char === "`") {
						state = char;
					}
				}

				// Is this a special comment?
				return state === "/**";
			}
		};

		// Private function highlights templates (It's hidden from public access)
		#highlightJavaScriptTemplate(token) {
			// What to wrap them templates in.
			let wrapTemplate = (text) =>
				`<span class="syntax-js-template">${this.escapeHTML(text)}</span>`;

			// To-be varibles.
			let findExpressionEnd;
			let skipTemplate;

			// We'll skip the strings that be quoted.
			let skipQuotedString = (source, start, quote) => {
				for (let i = start + 1; i < source.length; i++) {
					if (source[i] === "\\") {
						i++;
					} else if (source[i] === quote) {
						return i + 1;
					}
				}

				// The length of the source.
				return source.length;
			};

			// Find the end of an expression
			findExpressionEnd = (source, start) => {
				let depth = 1;

				// Loop through the source.
				for (let i = start; i < source.length; i++) {
					let char = source[i];
					let next = source[i + 1];

					if (char === '"' || char === "'") {
						i = skipQuotedString(source, i, char) - 1;
					} else if (char === "`") {
						i = skipTemplate(source, i) - 1;
					} else if (char === "/" && next === "/") {
						i += 2;
						while (i < source.length && source[i] !== "\n") i++;
					} else if (char === "/" && next === "*") {
						i += 2;
						while (
							i < source.length &&
							!(source[i] === "*" && source[i + 1] === "/")
						)
							i++;
						i++;
					} else if (char === "{") {
						depth++;
					} else if (char === "}" && --depth === 0) {
						return i;
					}
				}

				return -1;
			};

			// Skip the templates.
			skipTemplate = (source, start) => {
				// Loop through the source, starting one point off from the start
				for (let i = start + 1; i < source.length; i++) {
					if (source[i] === "\\") {
						i++;
					} else if (source[i] === "`") {
						return i + 1;
					} else if (source[i] === "$" && source[i + 1] === "{") {
						const end = findExpressionEnd(source, i + 2);
						if (end === -1) return source.length;
						i = end;
					}
				}

				// The thing's full source.
				return source.length;
			};

			// The final result, and the start of the raw template script.
			let result = "";
			let rawStart = 0;

			// Find each JavaScript expression inside the template literal by looping through the tokens.
			for (let i = 1; i < token.length - 1; i++) {
				if (token[i] === "\\") {
					i++;
					continue;
				}

				// Have we encountered a template?!
				if (token[i] !== "$" || token[i + 1] !== "{") continue;

				// Find the end of the template.
				const expressionEnd = findExpressionEnd(token, i + 2);
				if (expressionEnd === -1) break; // STOP. We cannot continue.

				// Continue highlighting that token.
				result += wrapTemplate(token.slice(rawStart, i + 2));
				result += this.highlightJavaScript(
					token.slice(i + 2, expressionEnd),
				);
				result += wrapTemplate("}");

				// Continue adding to these variables, too.
				i = expressionEnd;
				rawStart = i + 1;
			}

			// Wrap up them templates.
			return result + wrapTemplate(token.slice(rawStart));
		}

		// Tools
		tools() {
			// The current language.
			const language = this.getLanguage().lang;

			// We can reuse this inside functions and eventListeners.
			var masterThis = this;

			// Signal.
			const listenerOptions = { signal: this._setupController.signal };

			// Modes that lack any code-required material.
			if (["plaintext", "undefined", "markdown"].includes(language)) {
				return;
			}

			// Text editor
			var ta = this.editor.querySelector(".henry-editor-content");

			// Pairs for the NON-HTML languages to open automatically
			let autoPairsByLanguage = {
				javascript: {
					"{": "}",
					"[": "]",
					"(": ")",
					'"': '"',
					"'": "'",
					"`": "`",
				},
				js: {
					"{": "}",
					"[": "]",
					"(": ")",
					'"': '"',
					"'": "'",
					"`": "`",
				},
				python: { "{": "}", "[": "]", '"': '"', "'": "'" },
				cpp: { "{": "}", "[": "]", "(": ")", '"': '"', "'": "'" },
				json: { "{": "}", '"': '"' },
				css: { "{": "}", '"': '"', "'": "'", "(": ")" },
			};

			// Pairs that open for you when enter is pressed.
			let enterPairsByLanguage = {
				javascript: { "{": "}", "[": "]", "(": ")" },
				js: { "{": "}", "[": "]", "(": ")" },
				python: { "{": "}", "[": "]" },
				cpp: { "{": "}", "[": "]", "(": ")" },
				json: { "{": "}" },
				css: { "{": "}" },
			};

			// This functions checks to see if we're writing inside a raw text html tag.
			let __check = () => {
				// Do nothing if not html.
				if (this.getLanguage().lang !== "html")
					return this.getLanguage().lang;

				// If writing inside script
				if (
					EditorAPI.isInsideRawTextTag(ta.value, ta.selectionStart, [
						"sass-script",
						"script",
					])
				)
					return "javascript";
				if (
					EditorAPI.isInsideRawTextTag(ta.value, ta.selectionStart, [
						"sass-style",
						"style",
						"style-sass",
					])
				)
					return "css";
			};

			// Them cool pairs.
			var autoPairs = autoPairsByLanguage[__check()] || {};
			var enterPairs = enterPairsByLanguage[__check()] || {};

			// For enter
			function languageFeatures(e) {
				const start = ta.selectionStart;
				const end = ta.selectionEnd;

				autoPairs = autoPairsByLanguage[__check()] || {};
				enterPairs = enterPairsByLanguage[__check()] || {};

				// When the Enter key is pressed, and we are not selecting ANYTHING
				if (e.key === "Enter" && start === end) {
					let opener = ta.value[start - 1];
					let closer = enterPairs[opener];

					if (closer && ta.value[start] === closer) {
						let beforeCaret = ta.value.slice(0, start);
						let currentLine = beforeCaret.slice(
							beforeCaret.lastIndexOf("\n") + 1,
						);
						let outerIndent = currentLine.match(/^[\t ]*/)[0];
						let innerIndent = outerIndent + "    ";

						// Prevent default action
						e.preventDefault();

						ta.value =
							ta.value.slice(0, start) +
							"\n" +
							innerIndent +
							"\n" +
							outerIndent +
							ta.value.slice(end);

						// Place the caret on the indented blank line.
						ta.selectionStart = ta.selectionEnd =
							start + 1 + innerIndent.length;

						masterThis.renderOverlay();
						return;
					}
				}
			}

			ta.addEventListener("keydown", languageFeatures, listenerOptions);

			// JSDoc Comment feature: Continue JavaScript special comments on new lines.
			ta.addEventListener(
				"keydown",
				(event) => {
					// Void if already defaulted or enter key ain't pressed.
					if (event.defaultPrevented || event.key !== "Enter") return;

					// Only handle JavaScript, including JavaScript inside HTML script tags.
					if (!["javascript", "js"].includes(__check())) return;

					// Starts and ends.
					let start = ta.selectionStart;
					let end = ta.selectionEnd;

					// Do nothing if there is a selection or we're not in a special comment.
					if (
						start !== end ||
						!EditorAPI.isInsideSpecialComment(ta.value, start)
					)
						return;

					let beforeCaret = ta.value.slice(0, start);
					let lineStart = beforeCaret.lastIndexOf("\n") + 1;
					let currentLine = beforeCaret.slice(lineStart);
					let docStarMatch = currentLine.match(
						/^([ \t]*)\*(?:[ \t]?)/,
					);
					let indentation = docStarMatch
						? docStarMatch[1]
						: currentLine.match(/^[\t ]*/)[0];
					let insertion =
						"\n" + indentation + (docStarMatch ? "* " : " * ");

					// Prevent default action before updating the content
					event.preventDefault();

					ta.value = beforeCaret + insertion + ta.value.slice(end);
					ta.selectionStart = ta.selectionEnd =
						start + insertion.length;

					masterThis.renderOverlay();
				},
				listenerOptions,
			);

			// Checks to see if text is inside a comment or strng.
			let isInsideCommentString = (index, value) => {
				// Starter stuff.
				value = value || ta.value;
				let isPython = __check() === "python";
				let supportsSlashComments = [
					"javascript",
					"cpp",
					"css",
				].includes(__check());
				let state = null; // null, //, /*, #, ", ', or `

				// Loop through the indices.
				for (let i = 0; i < index; i++) {
					// The current looped character
					var char = value[i];

					// The character that comes after that!
					var next = value[i + 1];

					// JS Comments
					if (state === "//" || state === "#") {
						if (char === "\n") state = null;
					} else if (state === "/*") {
						if (char === "*" && next === "/") {
							state = null;
							i++;
						}
						// Python strings
					} else if (state === '"""' || state === "'''") {
						if (char === "\\") {
							i++; // Skip an escaped character
						} else if (value.startsWith(state, i)) {
							state = null;
							i += 2;
						}
					} else if (state) {
						if (char === "\\") {
							i++; // Skip an escaped character
						} else if (char === state) {
							state = null;
						}
						// Python Comments
					} else if (isPython && char === "#") {
						state = "#";
					} else if (
						supportsSlashComments &&
						char === "/" &&
						next === "/"
					) {
						state = "//";
						i++;
					} else if (
						supportsSlashComments &&
						char === "/" &&
						next === "*"
					) {
						state = "/*";
						i++;
						// Text
					} else if (
						char === '"' ||
						char === "'" ||
						(language === "javascript" && char === "`")
					) {
						// Python's triple quotes can span multiple lines.
						if (
							isPython &&
							next === char &&
							value[i + 2] === char
						) {
							state = char.repeat(3);
							i += 2;
						} else {
							state = char;
						}
					}
				}

				// Is there a state?
				return state !== null;
			};

			// Auto-close block comments.
			ta.addEventListener(
				"keydown",
				(event) => {
					// Under these conditions not will we continue.
					if (event.defaultPrevented || event.key !== "*") return;

					// Special keys be void.
					if (event.ctrlKey || event.metaKey || event.altKey) return;

					// Start of selection, end of selection, and the current language.
					const start = ta.selectionStart;
					const end = ta.selectionEnd;
					const currentLanguage = __check();

					// Invalid languages are void.
					if (
						!["javascript", "js", "css", "cpp"].includes(
							currentLanguage,
						)
					)
						return;

					// Void when user is selecting content.
					if (
						start !== end ||
						start === 0 ||
						ta.value[start - 1] !== "/"
					)
						return;

					// Void when typing inside a comment or a comment was just ended
					if (
						isInsideCommentString(start) ||
						ta.value.slice(start).startsWith("*/")
					)
						return;

					// Prevent default action.
					event.preventDefault();

					// Add the typed "*" and the closing "*/".
					ta.value =
						ta.value.slice(0, start) + "**/" + ta.value.slice(end);
					ta.selectionStart = ta.selectionEnd = start + 1;

					// Let the master render the overlay!
					masterThis.renderOverlay();
				},
				listenerOptions,
			);

			// Automatically open supported pairs and put the caret inside them.
			ta.addEventListener(
				"keydown",
				(event) => {
					if (event.ctrlKey || event.metaKey || event.altKey) return;

					// Starts and ends
					let start = ta.selectionStart;
					let end = ta.selectionEnd;

					// Update auto pairs.
					autoPairs = autoPairsByLanguage[__check()] || {};
					enterPairs = enterPairsByLanguage[__check()] || {};

					// Current value
					let value = ta.value;

					if (isInsideCommentString(start)) return;

					// Typing an opener inserts its closer.
					if (
						Object.prototype.hasOwnProperty.call(
							autoPairs,
							event.key,
						)
					) {
						let closer = autoPairs[event.key];
						let selectedText = ta.value.slice(start, end);

						// Prevent default action.
						event.preventDefault();

						if (start !== end) {
							// Wrap selected text and preserve its selection.
							ta.value =
								ta.value.slice(0, start) +
								event.key +
								selectedText +
								closer +
								ta.value.slice(end);

							ta.selectionStart = start + 1;
							ta.selectionEnd = end + 1;
						} else {
							// Avoid adding a duplicate closer if one is already at the caret.
							let closerToInsert =
								ta.value[start] === closer ? "" : closer;

							// Update the value
							ta.value =
								ta.value.slice(0, start) +
								event.key +
								closerToInsert +
								ta.value.slice(end);

							// Update selection
							ta.selectionStart = ta.selectionEnd = start + 1;
						}

						masterThis.renderOverlay();
						return;
					}

					// Typing a closer that's already at the caret moves past it.
					if (
						start === end &&
						Object.values(autoPairs).includes(event.key) &&
						ta.value[start] === event.key
					) {
						event.preventDefault();
						ta.selectionStart = ta.selectionEnd = start + 1;
					}
				},
				listenerOptions,
			);

			// Auto-deletion of pairs
			ta.addEventListener(
				"keydown",
				(event) => {
					// Do nothing in this case.
					if (
						event.key !== "Backspace" ||
						event.ctrlKey ||
						event.metaKey ||
						event.altKey
					)
						return;

					// Selection start and end.
					const start = ta.selectionStart,
						end = ta.selectionEnd;

					// Update the state.
					autoPairs = autoPairsByLanguage[__check()] || {};
					enterPairs = enterPairsByLanguage[__check()] || {};

					// If the user selects, or the value lacks a start, or the line is empty, or we're typing inside comments 'n' strings, we do nothing.
					if (
						start !== end ||
						start === 0 ||
						start === ta.value.length ||
						isInsideCommentString(start)
					)
						return;

					// The opening pair.
					let opener = ta.value[start - 1];
					if (autoPairs[opener] !== ta.value[start]) return;

					// Prevent the browser
					event.preventDefault();
					ta.value =
						ta.value.slice(0, start - 1) +
						ta.value.slice(start + 1);
					ta.selectionStart = ta.selectionEnd = start - 1;

					// Render the overlay (with masterThis)
					masterThis.renderOverlay();
				},
				listenerOptions,
			);

			// Keeping the same indent.
			ta.addEventListener(
				"keydown",
				(event) => {
					// If the enter key wasn't pressed, and the default action was already prevented, do nothing.
					if (event.defaultPrevented) return;
					if (event.key !== "Enter") return;

					// Essential vars.
					let start = ta.selectionStart;
					let end = ta.selectionEnd;
					autoPairs = autoPairsByLanguage[__check()] || {};
					enterPairs = enterPairsByLanguage[__check()] || {};

					// Expand an empty HTML tag pair onto separate lines.
					if (language === "html") {
						let beforeCaret = ta.value.slice(0, start);
						let afterCaret = ta.value.slice(end);

						let openingTagMatch = beforeCaret.match(
							/<([A-Za-z][A-Za-z0-9:-]*)(?:\s+[^<>]*)?>$/,
						);

						if (openingTagMatch) {
							let tagName = openingTagMatch[1];
							let closingTagPattern = new RegExp(
								`^</\\s*${tagName}\\s*>`,
								"i",
							);

							if (closingTagPattern.test(afterCaret)) {
								var currentLine = beforeCaret.slice(
									beforeCaret.lastIndexOf("\n") + 1,
								);
								var outerIndent =
									currentLine.match(/^[\t ]*/)[0];
								var innerIndent = outerIndent + "    ";

								event.preventDefault();

								ta.value =
									beforeCaret +
									"\n" +
									innerIndent +
									"\n" +
									outerIndent +
									afterCaret;

								// Place the caret on the indented blank line.
								ta.selectionStart = ta.selectionEnd =
									start + 1 + innerIndent.length;

								this.renderOverlay();
								return;
							}
						}
					}

					if (start === end && __check() === "python") {
						// Important variables like the current line's start and end, as well as caret and value.
						var value = ta.value;
						var lineStart = value.lastIndexOf("\n", start - 1) + 1;
						var lineEnd = value.indexOf("\n", start);
						var afterCaret = value.slice(
							start,
							lineEnd === -1 ? value.length : lineEnd,
						);

						// Code before caret; colon index.
						let codeBeforeCaret = value
							.slice(lineStart, start)
							.replace(/#.*$/, "")
							.trimEnd();
						let colonIndex = codeBeforeCaret.length - 1;

						// If the line ends with a :, and we ain't in no comment
						if (
							codeBeforeCaret.endsWith(":") &&
							/^\s*(?:#.*)?$/.test(afterCaret) &&
							!isInsideCommentString(
								lineStart + colonIndex,
								value,
							)
						) {
							// Indent.
							let indentation =
								value
									.slice(lineStart, start)
									.match(/^[\t ]*/)[0] + "    ";

							// Prevent default action
							event.preventDefault();

							// Update the editor accordingly.
							ta.value =
								value.slice(0, start) +
								"\n" +
								indentation +
								value.slice(start);
							ta.selectionStart = ta.selectionEnd =
								start + 1 + indentation.length;

							// Render the overlay
							masterThis.renderOverlay();
							return;
						}
					}

					if (start !== end) return;
					let beforeCaret = ta.value.slice(0, start);
					var currentLine = beforeCaret.slice(
						beforeCaret.lastIndexOf("\n") + 1,
					);

					// Copy the indentation at the start of this line.
					let indentation = currentLine.match(/^[\t ]*/)[0];

					event.preventDefault();

					ta.value =
						ta.value.slice(0, start) +
						"\n" +
						indentation +
						ta.value.slice(end);

					const newCaretPosition = start + 1 + indentation.length;
					ta.selectionStart = ta.selectionEnd = newCaretPosition;

					this.renderOverlay();
				},
				listenerOptions,
			);

			// HTML auto-tag closing
			if (language === "html") {
				const voidTags = new Set([
					"area",
					"base",
					"br",
					"col",
					"embed",
					"hr",
					"img",
					"input",
					"link",
					"meta",
					"param",
					"source",
					"track",
					"wbr",
				]);

				// Handle auto-closing of HTML tags.
				ta.addEventListener(
					"keydown",
					(event) => {
						if (event.key !== ">") return;

						// Only handle a caret, not a selected range.
						const start = ta.selectionStart;
						const end = ta.selectionEnd;
						if (
							start !== end ||
							EditorAPI.isInsideRawTextTag(ta.value, start)
						)
							return;

						const beforeCaret = ta.value.slice(0, start);

						// If the user is finishing a closing tag, align it with its matching opener.
						const closingTagMatch = beforeCaret.match(
							/<\/([A-Za-z][A-Za-z0-9:-]*)\s*$/,
						);

						if (closingTagMatch) {
							const tagName = closingTagMatch[1];
							const closingTagStart =
								start - closingTagMatch[0].length;
							const lineStart =
								beforeCaret.lastIndexOf(
									"\n",
									closingTagStart - 1,
								) + 1;
							const currentIndent = beforeCaret.slice(
								lineStart,
								closingTagStart,
							);

							// Only re-indent a closing tag that starts on its own line.
							if (/^[\t ]*$/.test(currentIndent)) {
								// Do not align closing tags for void elements.
								if (voidTags.has(tagName.toLowerCase())) {
									return;
								}

								//
								const sourceBeforeClosingTag = ta.value.slice(
									0,
									closingTagStart,
								);
								const tagPattern =
									/<!--[\s\S]*?-->|<\/?([A-Za-z][A-Za-z0-9:-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*>/g;
								const earlierTags = [
									...sourceBeforeClosingTag.matchAll(
										tagPattern,
									),
								];

								// Find the nearest unmatched opening tag of the same name.
								let nestedClosings = 0;
								let openingTag = null;

								for (
									let i = earlierTags.length - 1;
									i >= 0;
									i--
								) {
									const match = earlierTags[i];
									const fullTag = match[0];

									// Ignore comments and tags with a different name.
									if (fullTag.startsWith("<!--")) continue;
									if (
										match[1].toLowerCase() !==
										tagName.toLowerCase()
									)
										continue;

									if (/^<\//.test(fullTag)) {
										nestedClosings++;
									} else if (!/\/\s*>$/.test(fullTag)) {
										if (nestedClosings === 0) {
											openingTag = match;
											break;
										}
										nestedClosings--;
									}
								}

								if (openingTag) {
									const openingTagLineStart =
										sourceBeforeClosingTag.lastIndexOf(
											"\n",
											openingTag.index - 1,
										) + 1;
									const openingTagIndent =
										sourceBeforeClosingTag.slice(
											openingTagLineStart,
											openingTag.index,
										);

									// Only align when the opening tag itself starts its line.
									if (
										/^[\t ]*$/.test(openingTagIndent) &&
										openingTagIndent !== currentIndent
									) {
										event.preventDefault();

										const typedClosingTag = ta.value.slice(
											closingTagStart,
											start,
										);

										ta.value =
											ta.value.slice(0, lineStart) +
											openingTagIndent +
											typedClosingTag +
											">" +
											ta.value.slice(start);

										ta.selectionStart = ta.selectionEnd =
											lineStart +
											openingTagIndent.length +
											typedClosingTag.length +
											1;

										this.renderOverlay();
										return;
									}
								}
							}
						}

						// Match an opening tag being typed, with optional attributes.
						const openingTagMatch = beforeCaret.match(
							/<([A-Za-z][A-Za-z0-9:-]*)(?:\s+[^<>]*)?$/,
						);

						if (!openingTagMatch) return;

						const tagName = openingTagMatch[1];
						const tagText = openingTagMatch[0];

						// Don't add closing tags for HTML void elements or self-closing tags.
						if (
							voidTags.has(tagName.toLowerCase()) ||
							/\/\s*$/.test(tagText)
						) {
							return;
						}

						// If a matching close tag is already next, let ">" be typed normally.
						const afterCaret = ta.value.slice(end);
						const existingCloseTag = new RegExp(
							`^</\\s*${tagName}\\s*>`,
							"i",
						);
						if (existingCloseTag.test(afterCaret)) return;

						event.preventDefault();

						const closingTag = `</${tagName}>`;
						ta.value =
							ta.value.slice(0, start) +
							">" +
							closingTag +
							ta.value.slice(end);

						// Put the caret immediately after ">", inside the tag pair.
						ta.selectionStart = ta.selectionEnd = start + 1;

						// Update the overlay div.
						this.renderOverlay();
					},
					listenerOptions,
				);

				// Handle auto-quote insertion for HTML attributes.
				ta.addEventListener(
					"keydown",
					(event) => {
						if (event.key !== "=") return;

						const start = ta.selectionStart;
						const end = ta.selectionEnd;

						// Don't replace a selection or affect text outside a tag.
						if (start !== end) return;

						if (EditorAPI.isInsideRawTextTag(ta.value, start))
							return;

						const beforeCaret = ta.value.slice(0, start);
						const afterCaret = ta.value.slice(end);

						// The = must be inside an opening HTML tag.
						const lastOpeningBracket = beforeCaret.lastIndexOf("<");
						const lastClosingBracket = beforeCaret.lastIndexOf(">");

						if (lastOpeningBracket <= lastClosingBracket) return;
						if (
							beforeCaret.slice(lastOpeningBracket).includes("</")
						)
							return;

						// Leave quotes unchanged if the value is already opened or completed.
						if (/^["']/.test(afterCaret)) return;
						if (/["']/.test(beforeCaret.slice(-1))) return;

						event.preventDefault();

						ta.value =
							ta.value.slice(0, start) +
							'=""' +
							ta.value.slice(end);

						// Place the caret between the two quotes.
						ta.selectionStart = ta.selectionEnd = start + 2;

						this.renderOverlay();
					},
					listenerOptions,
				);

				// Handle auto-quote skipping for HTML attributes.
				ta.addEventListener(
					"keydown",
					(event) => {
						// Handle double and single attribute quotes.
						if (event.key !== '"' && event.key !== "'") return;

						const start = ta.selectionStart;
						const end = ta.selectionEnd;

						// Skip only when there is a caret, not a selection.
						if (start !== end) return;

						// Don't handle quotes inside raw-text blocks.
						if (EditorAPI.isInsideRawTextTag(ta.value, start))
							return;

						const beforeCaret = ta.value.slice(0, start);
						const afterCaret = ta.value.slice(end);

						// Ensure the caret is inside an opening HTML tag.
						const lastOpeningBracket = beforeCaret.lastIndexOf("<");
						const lastClosingBracket = beforeCaret.lastIndexOf(">");

						if (lastOpeningBracket <= lastClosingBracket) return;
						if (
							beforeCaret.slice(lastOpeningBracket).includes("</")
						)
							return;

						// Skip the existing quote instead of inserting another one.
						if (afterCaret[0] === event.key) {
							event.preventDefault();
							ta.selectionStart = ta.selectionEnd = start + 1;
						}
					},
					listenerOptions,
				);

				// Automatically close HTML comments. Void inside <script> and <style>. This also includes <sass-style> and <style-sass> for the SASS-styled elements.
				ta.addEventListener(
					"keydown",
					(event) => {
						if (event.key !== "-") return;

						const start = ta.selectionStart;
						const end = ta.selectionEnd;
						if (start !== end) return;

						// Make sure we aren't doing this inside <script>, <style>, <sass-style> or <style-sass>.
						if (EditorAPI.isInsideRawTextTag(ta.value, start))
							return;

						// YEP.
						const beforeCaret = ta.value.slice(0, start);
						const afterCaret = ta.value.slice(end);

						// Typing the final "-" in "<!--" completes the comment.
						if (!beforeCaret.endsWith("<!-")) return;

						// Don't duplicate an existing comment closer.
						if (afterCaret.startsWith("-->")) return;

						// Prevent default action.
						event.preventDefault();

						ta.value =
							ta.value.slice(0, start - 3) +
							"<!--  -->" +
							ta.value.slice(end);

						// Put the caret before the two closer dashes.
						ta.selectionStart = ta.selectionEnd =
							start - 3 + "<!-- ".length;

						// Like always, update it.
						this.renderOverlay();
					},
					listenerOptions,
				);
			}

			// Allow the creation of deletion of comments by pressing Ctrl/Command+/
			ta.addEventListener(
				"keydown",
				(e) => {
					// Accept only Ctrl+/
					if (e.key !== "/" || (!e.ctrlKey && !e.metaKey)) return;
					e.preventDefault(); // Prevent the default action

					switch (language) {
						case "json":
						case "plaintext":
						case "markdown":
							throw new APIError(
								`The current language used (${language}) either does not support or lacks the need for comments.`,
							);
							break;
						case "python":
							let value = ta.value;
							let start = ta.selectionStart;
							let end = ta.selectionEnd;

							// Finds the current line's start, which is the first character of the line where the caret is located. If the caret is on a line with a comment, it will return the start of that comment instead.
							let findCurrentLineStart = () => {
								// Start of the first line
								var firstLineStart =
									value.lastIndexOf("\n", start - 1) + 1;

								// Adjusted end
								var adjEnd = end;
								if (
									start !== end &&
									adjEnd > 0 &&
									value[adjEnd - 1] === "\n"
								) {
									adjEnd--;
								}

								// Start of the last line
								var lastLineStart =
									value.lastIndexOf("\n", adjEnd - 1) + 1;

								// The last line's end
								var lastLineEnd = value.indexOf(
									"\n",
									lastLineStart,
								);
								if (lastLineEnd === -1) {
									lastLineEnd = value.length;
								}

								// The current line's start
								return start === end ||
									firstLineStart === lastLineStart
									? firstLineStart
									: lastLineStart;
							};

							// This helper correctly returns the current index of the line, for situations such as more than line line having the same content. We must find the index of the line the caret is on, not the first instance of that line (which is what String.prototpe.indexOf does)
							let returnCurrentLineIndex = () => {
								let lineStart = findCurrentLineStart();
								let lineIndex = 0;

								for (let i = 0; i < lineStart; i++) {
									if (value[i] === "\n") {
										lineIndex++;
									}
								}

								return lineIndex;
							};

							// The current line's start
							let currentLineStart = findCurrentLineStart();

							// The current line's end
							let currentLineEnd = value.indexOf(
								"\n",
								currentLineStart,
							);
							if (currentLineEnd === -1)
								currentLineEnd = value.length;

							// The current line's text
							let lineText = value
								.slice(currentLineStart, currentLineEnd)
								.trim();

							// Is it commented?
							let isCommented = lineText.startsWith("#");

							// Strip a Python comment
							let stripComments = (l) => {
								const marker = l.match(/^([ \t]*)(#+)([ \t]?)/);

								// No leading comment marker: leave the line unchanged.
								if (!marker) return l;

								// Keep indentation; remove the leading run of # markers and one optional space.
								return marker[1] + l.slice(marker[0].length);
							};

							// Return these indices.
							let returnSelectionLineIndices = () => {
								const text = ta.value;
								const start = ta.selectionStart;
								const end = ta.selectionEnd;

								const startIndex = (
									text.slice(0, start).match(/\n/g) || []
								).length;
								const endPosition =
									start === end ? end : end - 1;
								const endIndex = (
									text.slice(0, endPosition).match(/\n/g) ||
									[]
								).length;

								return { startIndex, endIndex };
							};

							// When the user has selected something
							if (start !== end) {
								var lines =
									EditorAPI.returnSelectedLines(ta).lines;
								var indices = lines.map((line) => line.index);
								var contents = lines.map((line) => line.text);

								// Create a linesHaveComments array, and then declare each of the line's state.
								var linesHaveComments = [];
								for (var i in contents) {
									if (
										contents[i] ===
										stripComments(contents[i])
									) {
										linesHaveComments.push(false);
									} else {
										linesHaveComments.push(true);
									}
								}

								// The array that will contain what each comment will become after Ctrl+/ is pressed.
								var texts = [];

								// Loop through the states.
								for (var i in linesHaveComments) {
									var s = linesHaveComments[i];
									if (s) {
										texts.push(stripComments(contents[i]));
									} else {
										let lineMatch =
											contents[i].match(/^([ \t]*)(.*)$/);
										texts.push(
											lineMatch[1] + "# " + lineMatch[2],
										);
									}
								}

								// Return content before and after selection
								var found = EditorAPI.findLinesAroundRange(
									indices[0],
									indices[indices.length - 1],
									ta,
								);

								ta.value = found.before.join("");

								// The selectionSTART.
								const selectionStart = ta.value.length;

								// Loop through the selected lines
								for (let i = 0; i < texts.length; i++) {
									ta.value += texts[i];

									// Keeping addin'.
									if (i < texts.length - 1) {
										ta.value += "\n";
									}
								}

								// The selection end?
								const selectionEnd = ta.value.length;

								// Preserve the newline between the selection and following lines
								if (found.after.length > 0) {
									ta.value += "\n";
								}

								ta.value += found.after.join("");
								ta.setSelectionRange(
									selectionStart,
									selectionEnd,
								);

								// Render the overlay
								this.renderOverlay();

								// Don't continue with the normal commenting.
								return;
							}

							// Is it commented
							if (isCommented) {
								let stripped = stripComments(lineText); // Striped of comments

								// Modify
								ta.value =
									value.slice(0, currentLineStart) +
									stripped +
									value.slice(currentLineEnd);
								ta.setSelectionRange(
									currentLineStart,
									currentLineStart + stripped.length,
								);
							} else {
								// Modify the content
								ta.value =
									value.slice(0, currentLineStart) +
									`# ${lineText}` +
									value.slice(currentLineEnd);
								ta.setSelectionRange(
									currentLineStart + 2,
									currentLineStart + 2 + lineText.length,
								);
							}

							this.renderOverlay();
							break;
						case "javascript":
						case "css":
						case "html":
							let isA =
								language === "javascript" ||
								EditorAPI.isInsideRawTextTag(
									ta.value,
									ta.selectionStart,
									["script", "sass-script"],
								);

							// If this is a CSS scenario.
							if (
								language === "css" ||
								EditorAPI.isInsideRawTextTag(
									ta.value,
									ta.selectionStart,
									["style", "sass-style", "style-sass"],
								)
							) {
								let value = ta.value;
								let start = ta.selectionStart;
								let end = ta.selectionEnd;

								// Finds the current line's start, which is the first character of the line where the caret is located. If the caret is on a line with a comment, it will return the start of that comment instead.
								let findCurrentLineStart = () => {
									// Start of the first line
									var firstLineStart =
										value.lastIndexOf("\n", start - 1) + 1;

									// Adjusted end
									var adjEnd = end;
									if (
										start !== end &&
										adjEnd > 0 &&
										value[adjEnd - 1] === "\n"
									) {
										adjEnd--;
									}

									// Start of the last line
									var lastLineStart =
										value.lastIndexOf("\n", adjEnd - 1) + 1;

									// The last line's end
									var lastLineEnd = value.indexOf(
										"\n",
										lastLineStart,
									);
									if (lastLineEnd === -1) {
										lastLineEnd = value.length;
									}

									// The current line's start
									return start === end ||
										firstLineStart === lastLineStart
										? firstLineStart
										: lastLineStart;
								};

								// This helper correctly returns the current index of the line, for situations such as more than line line having the same content. We must find the index of the line the caret is on, not the first instance of that line (which is what String.prototpe.indexOf does)
								let returnCurrentLineIndex = () => {
									let lineStart = findCurrentLineStart();
									let lineIndex = 0;

									for (let i = 0; i < lineStart; i++) {
										if (value[i] === "\n") {
											lineIndex++;
										}
									}

									return lineIndex;
								};

								// Returns arrays containing the complete lines before and after the current line.
								let findPriorAfterBlocks = () => {
									// Keep each line's trailing newline in its string.
									const lines =
										value.match(/[^\n]*\n|[^\n]+$/g) || [];
									const currentLineIndex =
										returnCurrentLineIndex();

									return {
										before: lines.slice(
											0,
											currentLineIndex,
										),
										after: lines.slice(
											currentLineIndex + 1,
										),
										current: lines[currentLineIndex] || "",
									};
								};

								// The current line of text where the caret is located.
								let currentLineStart = findCurrentLineStart();

								let currentLineEnd = value.indexOf(
									"\n",
									currentLineStart,
								);
								if (currentLineEnd === -1)
									currentLineEnd = value.length;

								// Help us find the prior/before broks and the after blocks.
								let found = findPriorAfterBlocks();

								// Is the current line an HTML comment?
								let isCommented = value
									.slice(currentLineStart, currentLineEnd)
									.trim()
									.startsWith("/*");

								// The line's comment or non-comment text. For example, the text for /* MY TOES. */ would be MY TOES., and the text of the a line <p>OSD</p> would be <p>OSD</p>. The text includes everything but the comment code (<!-- and -->)
								let lineText;

								// If there's no HTML comments, we just return the whole text!
								if (!isCommented) {
									lineText = value
										.slice(currentLineStart, currentLineEnd)
										.trim();
								} else {
									// Otherwise, we filter for the HTML comment's text.
									let commentStart = value.indexOf(
										"/*",
										currentLineStart,
									);
									let commentEnd = value.indexOf(
										"*/",
										commentStart + 2,
									);

									// If there's no comment start or end, or if the comment end is before the comment start, we just return the whole line.
									if (
										commentStart === -1 ||
										commentEnd === -1 ||
										commentEnd < commentStart
									) {
										lineText = value
											.slice(
												currentLineStart,
												currentLineEnd,
											)
											.trim();
									} else {
										// Otherwise, we return the text between the comment start and end.
										lineText = value
											.slice(commentStart + 2, commentEnd)
											.trim();
									}
								}

								// When the line is empty, do nothing
								if (lineText === "") return;

								// If the text is commented, we'll uncomment it!
								if (isCommented) {
									// An array representing the /* and */ of the comment.
									String.findComment = (v) => {
										// The start of the comment.
										let commentStart = v.indexOf(
											"/*",
											currentLineStart,
										);

										// The end of the comment. We use lastIndexOf because */ may be part of the text, so lastIndexOf finds the last instance of */: the end.
										let commentEnd = v.indexOf(
											"*/",
											commentStart + 2,
										);

										// Return null if invalid.
										if (
											commentStart === -1 ||
											commentEnd === -1 ||
											commentEnd < commentStart
										) {
											return null;
										}

										// Return the comment's start and end!
										return [commentStart, commentEnd];
									};

									// The strings ends
									var ends = String.findComment(value);

									// Strip the comment of its comment tags.
									if (ends) {
										let commentStart = ends[0];
										let commentEnd = ends[1];

										// Update found.
										found = findPriorAfterBlocks();

										// These variables will later store the before and after lines as blocks.
										var combinedBeforeLines = "",
											combinedAfterLines = "";

										// Loop through the prior lines, and then keeping adding to it.
										for (var i in found.before) {
											var line = found.before[i];
											combinedBeforeLines += line;
										}

										// Loop through the after lines, and then keeping adding to it.
										for (var i in found.after) {
											var line = found.after[i];
											combinedAfterLines += line;
										}

										// Indentation:
										const indentation =
											found.current.match(/^[\t ]*/)[0];

										// The lien's ending!
										const lineEnding =
											found.current.match(
												/\r?\n$/,
											)?.[0] || "";

										// Update the value.
										ta.value =
											combinedBeforeLines +
											indentation +
											lineText +
											lineEnding +
											combinedAfterLines;

										ta.selectionStart = commentStart;
										ta.selectionEnd =
											commentStart + lineText.length;

										masterThis.renderOverlay();
									}
								}

								// Otherwise, we have to comment it.
								else {
									// We strip the current line from trailing new lines, and use lineEnding.
									let currentLine = found.current.replace(
										/\r?\n$/,
										"",
									);
									let lineEnding = found.current.slice(
										currentLine.length,
									);

									// Compelte the whole thing.
									let indentation = value
										.slice(currentLineStart, currentLineEnd)
										.match(/^[\t ]*/)[0];
									ta.value =
										value.slice(0, currentLineStart) +
										indentation +
										"/* " +
										lineText +
										" */" +
										value.slice(currentLineEnd);

									// We set the selection range.
									ta.setSelectionRange(
										currentLineStart + indentation.length,
										currentLineStart +
											found.current.length +
											6,
									);

									// Render overlay
									masterThis.renderOverlay();
								}
							}

							// If we aren't coding within a JavaScript block, we will just return and let the default behavior happen.
							if (
								!isA &&
								language === "html" &&
								!EditorAPI.isInsideRawTextTag(
									ta.value,
									ta.selectionStart,
									["style", "sass-style", "style-sass"],
								)
							) {
								let value = ta.value;
								let start = ta.selectionStart;
								let end = ta.selectionEnd;

								// Finds the current line's start, which is the first character of the line where the caret is located. If the caret is on a line with a comment, it will return the start of that comment instead.
								let findCurrentLineStart = () => {
									// Start of the first line
									var firstLineStart =
										value.lastIndexOf("\n", start - 1) + 1;

									// Adjusted end
									var adjEnd = end;
									if (
										start !== end &&
										adjEnd > 0 &&
										value[adjEnd - 1] === "\n"
									) {
										adjEnd--;
									}

									// Start of the last line
									var lastLineStart =
										value.lastIndexOf("\n", adjEnd - 1) + 1;

									// The last line's end
									var lastLineEnd = value.indexOf(
										"\n",
										lastLineStart,
									);
									if (lastLineEnd === -1) {
										lastLineEnd = value.length;
									}

									// The current line's start
									return start === end ||
										firstLineStart === lastLineStart
										? firstLineStart
										: lastLineStart;
								};

								// This helper correctly returns the current index of the line, for situations such as more than line line having the same content. We must find the index of the line the caret is on, not the first instance of that line (which is what String.prototpe.indexOf does)
								let returnCurrentLineIndex = () => {
									let lineStart = findCurrentLineStart();
									let lineIndex = 0;

									for (let i = 0; i < lineStart; i++) {
										if (value[i] === "\n") {
											lineIndex++;
										}
									}

									return lineIndex;
								};

								// Returns arrays containing the complete lines before and after the current line.
								let findPriorAfterBlocks = () => {
									// Keep each line's trailing newline in its string.
									const lines =
										value.match(/[^\n]*\n|[^\n]+$/g) || [];
									const currentLineIndex =
										returnCurrentLineIndex();

									return {
										before: lines.slice(
											0,
											currentLineIndex,
										),
										after: lines.slice(
											currentLineIndex + 1,
										),
										current: lines[currentLineIndex] || "",
									};
								};

								// The current line of text where the caret is located.
								let currentLineStart = findCurrentLineStart();

								// Help us find the prior/before broks and the after blocks.
								let found = findPriorAfterBlocks();

								// Is the current line an HTML comment?
								let isCommented = value
									.slice(currentLineStart, end)
									.trim()
									.startsWith("<!--");

								// The line's comment or non-comment text. For example, the text for <!-- MY TOES. --> would be MY TOES., and the text of the a line <p>OSD</p> would be <p>OSD</p>. The text includes everything but the comment code (<!-- and -->)
								let lineText;

								// If there's no HTML comments, we just return the whole text!
								if (!isCommented) {
									lineText = value
										.slice(currentLineStart, end)
										.trim();
								} else {
									// Otherwise, we filter for the HTML comment's text.
									let commentStart = value.indexOf(
										"<!--",
										currentLineStart,
									);
									let commentEnd = value.lastIndexOf("-->");

									// If there's no comment start or end, or if the comment end is before the comment start, we just return the whole line.
									if (
										commentStart === -1 ||
										commentEnd === -1 ||
										commentEnd < commentStart
									) {
										lineText = value
											.slice(currentLineStart, end)
											.trim();
									} else {
										// Otherwise, we return the text between the comment start and end.
										lineText = value
											.slice(commentStart + 4, commentEnd)
											.trim();
									}
								}

								// When the line is empty, do nothing
								if (lineText === "") return;

								// If the text is commented, we'll uncomment it!
								if (isCommented) {
									// An array representing the <!-- and --> of the comment.
									String.findComment = (v) => {
										// The start of the comment.
										let commentStart = v.indexOf(
											"<!--",
											currentLineStart,
										);

										// The end of the comment. We use lastIndexOf because --> may be part of the text, so lastIndexOf finds the last instance of -->: the end.
										let commentEnd = v.lastIndexOf("-->");

										// Return null if invalid.
										if (
											commentStart === -1 ||
											commentEnd === -1 ||
											commentEnd < commentStart
										) {
											return null;
										}

										// Return the comment's start and end!
										return [commentStart, commentEnd];
									};

									// The strings ends
									var ends = String.findComment(value);

									// Strip the comment of its comment tags.
									if (ends) {
										let commentStart = ends[0];
										let commentEnd = ends[1];

										// Update found.
										found = findPriorAfterBlocks();

										// These variables will later store the before and after lines as blocks.
										var combinedBeforeLines = "",
											combinedAfterLines = "";

										// Loop through the prior lines, and then keeping adding to it.
										for (var i in found.before) {
											var line = found.before[i];
											combinedBeforeLines += line;
										}

										// Loop through the after lines, and then keeping adding to it.
										for (var i in found.after) {
											var line = found.after[i];
											combinedAfterLines += line;
										}

										// Remove the comment tags.
										ta.value =
											combinedBeforeLines +
											value
												.slice(
													commentStart + 4,
													commentEnd,
												)
												.trim() +
											value.slice(commentEnd + 3);

										// Set the selection to the uncommented text.
										ta.selectionStart = commentStart;
										ta.selectionEnd =
											commentStart + lineText.length;

										masterThis.renderOverlay();
									}
								}

								// Otherwise, we have to comment it.
								else {
									// These variables will later store the before and after lines as blocks.
									var combinedBeforeLines = "",
										combinedAfterLines = "";

									found = findPriorAfterBlocks();

									// Loop through the prior lines, and then keeping adding to it.
									for (var i in found.before) {
										var line = found.before[i];
										combinedBeforeLines += line;
									}

									// Loop through the after lines, and then keeping adding to it.
									for (var i in found.after) {
										var line = found.after[i];
										combinedAfterLines += line;
									}

									// We strip the current line from trailing new lines, and use lineEnding.
									let currentLine = found.current.replace(
										/\r?\n$/,
										"",
									);
									let lineEnding = found.current.slice(
										currentLine.length,
									);

									// Compelte the whole thing.
									ta.value =
										combinedBeforeLines +
										"<!-- " +
										currentLine +
										" -->" +
										lineEnding +
										combinedAfterLines;

									// We set the selection range.
									ta.setSelectionRange(
										currentLineStart,
										currentLineStart +
											found.current.length +
											9,
									);

									// Render overlay
									masterThis.renderOverlay();
								}
								return;
							}

							// THIS
							let E = this;

							{
								if (
									EditorAPI.isInsideRawTextTag(
										ta.value,
										ta.selectionStart,
										["style", "sass-style", "style-sass"],
									)
								)
									return;

								function allowSelectedCommenting() {
									let value = ta.value;
									let start = ta.selectionStart;
									let end = ta.selectionEnd;

									// Finds the current line's start, which is the first character of the line where the caret is located. If the caret is on a line with a comment, it will return the start of that comment instead.
									let findCurrentLineStart = () => {
										// Start of the first line
										var firstLineStart =
											value.lastIndexOf("\n", start - 1) +
											1;

										// Adjusted end
										var adjEnd = end;
										if (
											start !== end &&
											adjEnd > 0 &&
											value[adjEnd - 1] === "\n"
										) {
											adjEnd--;
										}

										// Start of the last line
										var lastLineStart =
											value.lastIndexOf(
												"\n",
												adjEnd - 1,
											) + 1;

										// The last line's end
										var lastLineEnd = value.indexOf(
											"\n",
											lastLineStart,
										);
										if (lastLineEnd === -1) {
											lastLineEnd = value.length;
										}

										// The current line's start
										return start === end ||
											firstLineStart === lastLineStart
											? firstLineStart
											: lastLineStart;
									};

									// This helper correctly returns the current index of the line, for situations such as more than line line having the same content. We must find the index of the line the caret is on, not the first instance of that line (which is what String.prototpe.indexOf does)
									let returnCurrentLineIndex = () => {
										let lineStart = findCurrentLineStart();
										let lineIndex = 0;

										for (let i = 0; i < lineStart; i++) {
											if (value[i] === "\n") {
												lineIndex++;
											}
										}

										return lineIndex;
									};

									// The current line's start
									let currentLineStart =
										findCurrentLineStart();

									// The current line's end
									let currentLineEnd = value.indexOf(
										"\n",
										currentLineStart,
									);
									if (currentLineEnd === -1)
										currentLineEnd = value.length;

									// The current line's text
									let lineText = value
										.slice(currentLineStart, currentLineEnd)
										.trim();

									// Is it commented?
									let isCommented = lineText.startsWith("//");

									// Strip a JS comment
									let stripComments = (l) => {
										const marker = l.match(
											/^([ \t]*)(\/\/)([ \t]?)/,
										);

										// No leading comment marker: leave the line unchanged.
										if (!marker) return l;

										// Keep indentation; remove the leading run of // markers and one optional space.
										return (
											marker[1] +
											l.slice(marker[0].length)
										);
									};

									// Return these indices.
									let returnSelectionLineIndices = () => {
										const text = ta.value;
										const start = ta.selectionStart;
										const end = ta.selectionEnd;

										const startIndex = (
											text.slice(0, start).match(/\n/g) ||
											[]
										).length;
										const endPosition =
											start === end ? end : end - 1;
										const endIndex = (
											text
												.slice(0, endPosition)
												.match(/\n/g) || []
										).length;

										return { startIndex, endIndex };
									};

									// When the user has selected something
									if (start !== end) {
										var lines =
											EditorAPI.returnSelectedLines(
												ta,
											).lines;
										var indices = lines.map(
											(line) => line.index,
										);
										var contents = lines.map(
											(line) => line.text,
										);

										// Create a linesHaveComments array, and then declare each of the line's state.
										var linesHaveComments = [];
										for (var i in contents) {
											if (
												contents[i] ===
												stripComments(contents[i])
											) {
												linesHaveComments.push(false);
											} else {
												linesHaveComments.push(true);
											}
										}

										// The array that will contain what each comment will become after Ctrl+/ is pressed.
										var texts = [];

										// Loop through the states.
										for (var i in linesHaveComments) {
											var s = linesHaveComments[i];
											if (s) {
												let lineMatch =
													contents[i].match(
														/^([ \t]*)(.*)$/,
													);
												texts.push(
													stripComments(contents[i]),
												);
											} else {
												let lineMatch =
													contents[i].match(
														/^([ \t]*)(.*)$/,
													);
												texts.push(
													lineMatch[1] +
														"// " +
														lineMatch[2],
												);
											}
										}

										// Return content before and after selection
										var found =
											EditorAPI.findLinesAroundRange(
												indices[0],
												indices[indices.length - 1],
												ta,
											);

										// Assign the before values.
										ta.value = found.before.join("");

										// The selectionSTART.
										const selectionStart = ta.value.length;

										// Loop through the selected lines
										for (let i = 0; i < texts.length; i++) {
											ta.value += texts[i];

											// Keeping addin'.
											if (i < texts.length - 1) {
												ta.value += "\n";
											}
										}

										// The selection end?
										const selectionEnd = ta.value.length;

										// Preserve the newline between the selection and following lines
										if (found.after.length > 0) {
											ta.value += "\n";
										}

										ta.value += found.after.join("");
										ta.setSelectionRange(
											selectionStart,
											selectionEnd,
										);

										// Render the overlay
										E.renderOverlay();

										// Don't continue with the normal commenting.
										return true;
									}

									return false;
								}

								if (allowSelectedCommenting()) return;

								let value = ta.value;
								let selectionStart = ta.selectionStart;
								let selectionEnd = ta.selectionEnd;

								let firstLineStart =
									value.lastIndexOf(
										"\n",
										selectionStart - 1,
									) + 1;

								let adjustedSelectionEnd = selectionEnd;

								if (
									selectionStart !== selectionEnd &&
									adjustedSelectionEnd > 0 &&
									value[adjustedSelectionEnd - 1] === "\n"
								) {
									adjustedSelectionEnd--;
								}

								// Block start, block end; These little guys are the start and end of the block of text that will be commented or uncommented.
								let blockStart = firstLineStart;
								let blockEnd = adjustedSelectionEnd;

								if (blockEnd <= blockStart) {
									blockEnd = value.indexOf("\n", blockStart);
									if (blockEnd === -1)
										blockEnd = value.length;
								} else {
									let lastLineStart =
										value.lastIndexOf(
											"\n",
											adjustedSelectionEnd - 1,
										) + 1;

									blockEnd = value.indexOf(
										"\n",
										lastLineStart,
									);
									if (blockEnd === -1)
										blockEnd = value.length;
								}

								let block = value.slice(blockStart, blockEnd);
								let lines = block.split("\n");
								let edits = [];

								// All commented lines.
								const allCommented =
									lines.length > 0 &&
									lines.every((line) =>
										/^[ \t]*\/\//.test(line),
									);
								let relativeOffset = 0;

								for (var line of lines) {
									var indentation = line.match(/^[ \t]*/)[0];
									var markerPosition =
										blockStart +
										relativeOffset +
										indentation.length;
									var alreadyCommented = line
										.slice(indentation.length)
										.startsWith("//");

									if (allCommented) {
										if (!alreadyCommented) continue;

										let removeEnd = markerPosition + 2;

										if (value[removeEnd] === " ") {
											removeEnd++;
										}

										edits.push({
											start: markerPosition,
											end: removeEnd,
											replacement: "",
										});
									} else if (!alreadyCommented) {
										edits.push({
											start: markerPosition,
											end: markerPosition,
											replacement: "// ",
										});
									}

									relativeOffset += line.length + 1;
								}

								var updatedValue = value;

								for (var i = edits.length - 1; i >= 0; i--) {
									const edit = edits[i];

									updatedValue =
										updatedValue.slice(0, edit.start) +
										edit.replacement +
										updatedValue.slice(edit.end);
								}

								// Updated it.
								ta.value = updatedValue;

								// Map out a position.
								let mapPosition = (position) => {
									let shift = 0;

									for (var edit of edits) {
										if (position < edit.start) break;

										let removedLength =
											edit.end - edit.start;
										let addedLength =
											edit.replacement.length;

										if (
											position >= edit.start &&
											position <= edit.end
										) {
											return edit.start + addedLength;
										}

										shift += addedLength - removedLength;
									}

									return position + shift;
								};

								let mappedStart = mapPosition(selectionStart);
								let mappedEnd = mapPosition(selectionEnd);

								if (selectionStart === selectionEnd) {
									// The original line is the line where the caret is located before any edits are made. This is used to determine if the caret is on an empty line, in which case it will be moved to the end of the comment marker after commenting.
									const originalLine = value.slice(
										value.lastIndexOf(
											"\n",
											selectionStart - 1,
										) + 1,
										value.indexOf("\n", selectionStart) ===
											-1
											? value.length
											: value.indexOf(
													"\n",
													selectionStart,
												),
									);

									if (originalLine.trim() === "") {
										const caretLineStart =
											value.lastIndexOf(
												"\n",
												selectionStart - 1,
											) + 1;

										let caretLineEnd = value.indexOf(
											"\n",
											caretLineStart,
										);
										if (caretLineEnd === -1)
											caretLineEnd = value.length;

										const caretLineEdit = edits.find(
											(edit) =>
												edit.replacement === "// " &&
												edit.start >= caretLineStart &&
												edit.start <= caretLineEnd,
										);

										if (caretLineEdit) {
											const shiftBeforeEdit = edits
												.filter(
													(edit) =>
														edit.start <
														caretLineEdit.start,
												)
												.reduce(
													(shift, edit) =>
														shift +
														edit.replacement
															.length -
														(edit.end - edit.start),
													0,
												);

											mappedStart =
												caretLineEdit.start +
												shiftBeforeEdit +
												caretLineEdit.replacement
													.length;

											mappedEnd = mappedStart;
										}
									}
								}

								ta.setSelectionRange(mappedStart, mappedEnd);

								// Render the overlay after everything is handled.
								masterThis.renderOverlay();
								break;
							}
						case "cpp":
						case "js":
							// Same thing as for JAVASCRIPT.
							(function () {
								function allowSelectedCommenting() {
									let value = ta.value;
									let start = ta.selectionStart;
									let end = ta.selectionEnd;

									// Finds the current line's start, which is the first character of the line where the caret is located. If the caret is on a line with a comment, it will return the start of that comment instead.
									let findCurrentLineStart = () => {
										// Start of the first line
										var firstLineStart =
											value.lastIndexOf("\n", start - 1) +
											1;

										// Adjusted end
										var adjEnd = end;
										if (
											start !== end &&
											adjEnd > 0 &&
											value[adjEnd - 1] === "\n"
										) {
											adjEnd--;
										}

										// Start of the last line
										var lastLineStart =
											value.lastIndexOf(
												"\n",
												adjEnd - 1,
											) + 1;

										// The last line's end
										var lastLineEnd = value.indexOf(
											"\n",
											lastLineStart,
										);
										if (lastLineEnd === -1) {
											lastLineEnd = value.length;
										}

										// The current line's start
										return start === end ||
											firstLineStart === lastLineStart
											? firstLineStart
											: lastLineStart;
									};

									// This helper correctly returns the current index of the line, for situations such as more than line line having the same content. We must find the index of the line the caret is on, not the first instance of that line (which is what String.prototpe.indexOf does)
									let returnCurrentLineIndex = () => {
										let lineStart = findCurrentLineStart();
										let lineIndex = 0;

										for (let i = 0; i < lineStart; i++) {
											if (value[i] === "\n") {
												lineIndex++;
											}
										}

										return lineIndex;
									};

									// The current line's start
									let currentLineStart =
										findCurrentLineStart();

									// The current line's end
									let currentLineEnd = value.indexOf(
										"\n",
										currentLineStart,
									);
									if (currentLineEnd === -1)
										currentLineEnd = value.length;

									// The current line's text
									let lineText = value
										.slice(currentLineStart, currentLineEnd)
										.trim();

									// Is it commented?
									let isCommented = lineText.startsWith("//");

									// Strip a JS comment
									let stripComments = (l) => {
										const marker = l.match(
											/^([ \t]*)(\/\/)([ \t]?)/,
										);

										// No leading comment marker: leave the line unchanged.
										if (!marker) return l;

										// Keep indentation; remove the leading run of // markers and one optional space.
										return (
											marker[1] +
											l.slice(marker[0].length)
										);
									};

									// Return these indices.
									let returnSelectionLineIndices = () => {
										const text = ta.value;
										const start = ta.selectionStart;
										const end = ta.selectionEnd;

										const startIndex = (
											text.slice(0, start).match(/\n/g) ||
											[]
										).length;
										const endPosition =
											start === end ? end : end - 1;
										const endIndex = (
											text
												.slice(0, endPosition)
												.match(/\n/g) || []
										).length;

										return { startIndex, endIndex };
									};

									// When the user has selected something
									if (start !== end) {
										var lines =
											EditorAPI.returnSelectedLines(
												ta,
											).lines;
										var indices = lines.map(
											(line) => line.index,
										);
										var contents = lines.map(
											(line) => line.text,
										);

										// Create a linesHaveComments array, and then declare each of the line's state.
										var linesHaveComments = [];
										for (var i in contents) {
											if (
												contents[i] ===
												stripComments(contents[i])
											) {
												linesHaveComments.push(false);
											} else {
												linesHaveComments.push(true);
											}
										}

										// The array that will contain what each comment will become after Ctrl+/ is pressed.
										var texts = [];

										// Loop through the states.
										for (var i in linesHaveComments) {
											var s = linesHaveComments[i];
											if (s) {
												let lineMatch =
													contents[i].match(
														/^([ \t]*)(.*)$/,
													);
												texts.push(
													stripComments(contents[i]),
												);
											} else {
												let lineMatch =
													contents[i].match(
														/^([ \t]*)(.*)$/,
													);
												texts.push(
													lineMatch[1] +
														"// " +
														lineMatch[2],
												);
											}
										}

										// Return content before and after selection
										var found =
											EditorAPI.findLinesAroundRange(
												indices[0],
												indices[indices.length - 1],
												ta,
											);

										// Assign the before values.
										ta.value = found.before.join("");

										// The selectionSTART.
										const selectionStart = ta.value.length;

										// Loop through the selected lines
										for (let i = 0; i < texts.length; i++) {
											ta.value += texts[i];

											// Keeping addin'.
											if (i < texts.length - 1) {
												ta.value += "\n";
											}
										}

										// The selection end?
										const selectionEnd = ta.value.length;

										// Preserve the newline between the selection and following lines
										if (found.after.length > 0) {
											ta.value += "\n";
										}

										ta.value += found.after.join("");
										ta.setSelectionRange(
											selectionStart,
											selectionEnd,
										);

										// Render the overlay
										E.renderOverlay();

										// Don't continue with the normal commenting.
										return true;
									}

									return false;
								}

								if (allowSelectedCommenting()) return;

								let value = ta.value;
								let selectionStart = ta.selectionStart;
								let selectionEnd = ta.selectionEnd;

								let firstLineStart =
									value.lastIndexOf(
										"\n",
										selectionStart - 1,
									) + 1;

								let adjustedSelectionEnd = selectionEnd;

								if (
									selectionStart !== selectionEnd &&
									adjustedSelectionEnd > 0 &&
									value[adjustedSelectionEnd - 1] === "\n"
								) {
									adjustedSelectionEnd--;
								}

								// Block start, block end; These little guys are the start and end of the block of text that will be commented or uncommented.
								let blockStart = firstLineStart;
								let blockEnd = adjustedSelectionEnd;

								if (blockEnd <= blockStart) {
									blockEnd = value.indexOf("\n", blockStart);
									if (blockEnd === -1)
										blockEnd = value.length;
								} else {
									let lastLineStart =
										value.lastIndexOf(
											"\n",
											adjustedSelectionEnd - 1,
										) + 1;

									blockEnd = value.indexOf(
										"\n",
										lastLineStart,
									);
									if (blockEnd === -1)
										blockEnd = value.length;
								}

								let block = value.slice(blockStart, blockEnd);
								let lines = block.split("\n");
								let edits = [];

								// All commented lines.
								const allCommented =
									lines.length > 0 &&
									lines.every((line) =>
										/^[ \t]*\/\//.test(line),
									);
								let relativeOffset = 0;

								for (var line of lines) {
									var indentation = line.match(/^[ \t]*/)[0];
									var markerPosition =
										blockStart +
										relativeOffset +
										indentation.length;
									var alreadyCommented = line
										.slice(indentation.length)
										.startsWith("//");

									if (allCommented) {
										if (!alreadyCommented) continue;

										let removeEnd = markerPosition + 2;

										if (value[removeEnd] === " ") {
											removeEnd++;
										}

										edits.push({
											start: markerPosition,
											end: removeEnd,
											replacement: "",
										});
									} else if (!alreadyCommented) {
										edits.push({
											start: markerPosition,
											end: markerPosition,
											replacement: "// ",
										});
									}

									relativeOffset += line.length + 1;
								}

								var updatedValue = value;

								for (var i = edits.length - 1; i >= 0; i--) {
									const edit = edits[i];

									updatedValue =
										updatedValue.slice(0, edit.start) +
										edit.replacement +
										updatedValue.slice(edit.end);
								}

								// Updated it.
								ta.value = updatedValue;

								// Map out a position.
								let mapPosition = (position) => {
									let shift = 0;

									for (var edit of edits) {
										if (position < edit.start) break;

										let removedLength =
											edit.end - edit.start;
										let addedLength =
											edit.replacement.length;

										if (
											position >= edit.start &&
											position <= edit.end
										) {
											return edit.start + addedLength;
										}

										shift += addedLength - removedLength;
									}

									return position + shift;
								};

								let mappedStart = mapPosition(selectionStart);
								let mappedEnd = mapPosition(selectionEnd);

								if (selectionStart === selectionEnd) {
									// The original line is the line where the caret is located before any edits are made. This is used to determine if the caret is on an empty line, in which case it will be moved to the end of the comment marker after commenting.
									const originalLine = value.slice(
										value.lastIndexOf(
											"\n",
											selectionStart - 1,
										) + 1,
										value.indexOf("\n", selectionStart) ===
											-1
											? value.length
											: value.indexOf(
													"\n",
													selectionStart,
												),
									);

									if (originalLine.trim() === "") {
										const caretLineStart =
											value.lastIndexOf(
												"\n",
												selectionStart - 1,
											) + 1;

										let caretLineEnd = value.indexOf(
											"\n",
											caretLineStart,
										);
										if (caretLineEnd === -1)
											caretLineEnd = value.length;

										const caretLineEdit = edits.find(
											(edit) =>
												edit.replacement === "// " &&
												edit.start >= caretLineStart &&
												edit.start <= caretLineEnd,
										);

										if (caretLineEdit) {
											const shiftBeforeEdit = edits
												.filter(
													(edit) =>
														edit.start <
														caretLineEdit.start,
												)
												.reduce(
													(shift, edit) =>
														shift +
														edit.replacement
															.length -
														(edit.end - edit.start),
													0,
												);

											mappedStart =
												caretLineEdit.start +
												shiftBeforeEdit +
												caretLineEdit.replacement
													.length;

											mappedEnd = mappedStart;
										}
									}
								}

								ta.setSelectionRange(mappedStart, mappedEnd);

								// Render the overlay after everything is handled.
								masterThis.renderOverlay();
							})();
							break;
					}
				},
				listenerOptions,
			);
		}

		// Escape that HTML.
		escapeHTML(text) {
			return text.replace(
				/[&<>"]/g,
				(character) =>
					({
						"&": "&amp;",
						"<": "&lt;",
						">": "&gt;",
						'"': "&quot;",
					})[character],
			);
		}

		// Create the lines
		lines() {
			// The lines
			const lines = this.editor.querySelector(".editor-lines"),
				ta = this.editor.querySelector(".henry-editor-content");

			// Each of the lines
			var talines = ta.value.split("\n"),
				html = "";

			// Loop through the lines
			for (var i = 0; i < talines.length; i++) {
				// Each individual line
				let line = talines[i];

				html += `<div class="editor-line">${Number(i + 1)}</div>`;
			}

			lines.innerHTML = html;
		}

		// Runs all generic features in one breath.
		setup() {
			// Text Editor
			const ta = this.editor.querySelector(".henry-editor-content");

			if (!ta) return; // prevent crashes if textarea missing

			// Setup this controller.
			this._setupController?.abort();
			this._setupController = new AbortController();
			const listenerOptions = { signal: this._setupController.signal };

			// Allow the tools.
			this.tools();

			// Setup 1: Tab Indentation
			ta.addEventListener(
				"keydown",
				(e) => {
					// Only handle TAB key
					if (e.key !== "Tab") return;

					e.preventDefault();

					// Current value
					const v = ta.value;

					// Start and end of selection
					const start = ta.selectionStart;
					const end = ta.selectionEnd;

					// Normal indentations
					if (start == end) {
						// Insert four spaces
						ta.value = v.slice(0, start) + "    " + v.slice(end);

						// Move cursor after indentation
						ta.selectionStart = ta.selectionEnd = start + 4;

						this.renderOverlay();
						// STOP!
						return;
					}

					// Otherwise tab up selected content.
					let before = v.slice(0, start);
					let selected = v.slice(start, end);
					let after = v.slice(end);
					// Otherwise tab selected content.

					// Indent every line touched by the selection.
					let lineStart = v.lastIndexOf("\n", start - 1) + 1;
					let blockEnd = end;

					// Include the rest of the final line if the selection ends mid-line.
					if (blockEnd > lineStart && v[blockEnd - 1] !== "\n") {
						const nextLine = v.indexOf("\n", blockEnd);
						blockEnd = nextLine === -1 ? v.length : nextLine;
					}

					let selectedBlock = v.slice(lineStart, blockEnd);
					let endsWithNewline = selectedBlock.endsWith("\n");
					let lines = (
						endsWithNewline
							? selectedBlock.slice(0, -1)
							: selectedBlock
					).split("\n");

					let indented =
						lines.map((line) => "    " + line).join("\n") +
						(endsWithNewline ? "\n" : "");

					// Update the text, selection, and rendering.
					ta.value =
						v.slice(0, lineStart) + indented + v.slice(blockEnd);
					ta.selectionStart = start + 4;
					ta.selectionEnd = end + lines.length * 4;
					this.renderOverlay();
				},
				listenerOptions,
			);

			// Setup 2: Tab Deletion
			ta.addEventListener(
				"keydown",
				(e) => {
					// Void when the default action was already prevented.
					if (e.defaultPrevented) return;

					// Void when the Backspace key wasn't pressed.
					if (e.key != "Backspace") return;

					// Start and end of the selection.
					const start = ta.selectionStart;
					const end = ta.selectionEnd;
					if (start === end && start > 0) {
						const value = ta.value;

						// Count the spaces immediately before caret
						let i = start - 1;
						let spaceCount = 0;
						while (i >= 0 && value[i] === " ") {
							spaceCount++;
							i--;
						}

						// When there are spaces, delete them in multiples of 4.
						if (spaceCount > 0) {
							// Prevent default action.
							e.preventDefault();

							// Calculate how many spaces to delete to align with the nearest multiple of 4.
							const remainder = spaceCount % 4;
							const toDelete = remainder === 0 ? 4 : remainder;

							ta.value =
								value.slice(0, start - toDelete) +
								value.slice(end);

							const newPos = start - toDelete;
							ta.selectionStart = ta.selectionEnd = newPos;

							// Redraw before calling any other update functions.
							this.renderOverlay();
							return;
						}
					}
				},
				listenerOptions,
			);

			// Setup 3: Scroll Synchronization
			ta.addEventListener(
				"scroll",
				() => {
					const overlay = this.editor.querySelector(
						".henry-editor-overlay",
					);

					// Do nothing if the overlay is invalid or doesn't exist.
					if (!overlay) return;

					// Sync overlay's scroll dimensions.
					overlay.scrollTop = ta.scrollTop;
					overlay.scrollLeft = ta.scrollLeft;
				},
				listenerOptions,
			);

			ta.addEventListener(
				"input",
				() => this.renderOverlay(),
				listenerOptions,
			);

			// Many, many updates.
			["keyup", "click", "select"].forEach((eventName) => {
				ta.addEventListener(
					eventName,
					() => this.renderOverlay(),
					listenerOptions,
				);
			});
		}

		getLanguage() {
			// Divide language into two sections, if 2nd is specified
			let a = String(this.editor.dataset.language || "undefined")
				.toLowerCase()
				.split("/");

			// Sections.
			let b = a[0] || "plaintext",
				c = a[1] || null;

			// Return this object
			return { lang: b, mode: c };
		}

		// Update Overlay Content
		renderOverlay() {
			// Texteditor, Overlay.
			let ta = this.editor.querySelector(".henry-editor-content");
			let overlay = this.editor.querySelector(".henry-editor-overlay");

			// Do nothing if inexistent
			if (!ta || !overlay) return;

			// Match the overlay to the textarea's visible text area. clientWidth/clientHeight exclude the textarea's scrollbar and border.
			overlay.style.width = `${ta.clientWidth}px`;
			overlay.style.height = `${ta.clientHeight}px`;

			// Keep the overlay at the same scroll position as the textarea
			overlay.scrollTop = ta.scrollTop;
			overlay.scrollLeft = ta.scrollLeft;

			// Highlight things
			this.highlight();

			// Updates
			this.lines();
		}

		// Highlight delimeters
		highlightCodeDelimiters(highlighted, source, caret, language) {
			// Delimeters
			let openers = { "(": ")", "[": "]", "{": "}" };
			let closers = { ")": "(", "]": "[", "}": "{" };

			// Important variables
			let stack = [];
			let pairs = [];
			let errors = new Set(); // A new set of errors.
			let isPython = language === "python"; // Are we coding in Python?
			let supportsSlashComments = ["javascript", "js", "cpp"].includes(
				language,
			);
			let state = null; // Current state.

			// Loop through the code/source.
			for (let i = 0; i < source.length; i++) {
				let char = source[i];
				let next = source[i + 1];

				// One-line Comments.
				if (state === "//" || state === "#") {
					if (char === "\n") state = null;
					continue;
				}

				// Multi-line JS/CSS/C++ comments.
				if (state === "/*") {
					if (char === "*" && next === "/") {
						state = null;
						i++;
					}
					continue;
				}

				// Others.
				if (state) {
					if (char === "\\") {
						i++;
					} else if (
						state.length === 3 &&
						source.startsWith(state, i)
					) {
						state = null;
						i += 2;
					} else if (state.length === 1 && char === state) {
						state = null;
					}
					continue;
				}

				// Mmm, it's Python.
				if (isPython && char === "#") {
					state = "#";
					continue;
				}

				// If slassh comments are supported.
				if (supportsSlashComments && char === "/" && next === "/") {
					state = "//";
					i++;
					continue;
				}

				// Look a-here. It be a me.
				if (supportsSlashComments && char === "/" && next === "*") {
					state = "/*";
					i++;
					continue;
				}

				// Don't except them quotes.
				if (
					char === '"' ||
					char === "'" ||
					((language === "javascript" || language === "js") &&
						char === "`")
				) {
					state =
						isPython &&
						source[i + 1] === char &&
						source[i + 2] === char
							? char.repeat(3)
							: char;

					if (state.length === 3) i += 2;
					continue;
				}

				if (openers[char]) {
					stack.push({ char, index: i });
				} else if (closers[char]) {
					if (
						stack.length &&
						stack[stack.length - 1].char === closers[char]
					) {
						pairs.push({ opening: stack.pop().index, closing: i });
					} else {
						// Add them errors.
						errors.add(i);
					}
				}
			}

			// Any open delimiters left over are unclosed.
			for (var delimiter of stack) {
				errors.add(delimiter.index);
			}

			// The highlights.
			const highlights = new Map();

			// Looping through the pairs to highlight the matching pair next to the caret.
			for (var pair of pairs) {
				if (
					caret === pair.opening ||
					caret === pair.opening + 1 ||
					caret === pair.closing ||
					caret === pair.closing + 1
				) {
					highlights.set(
						pair.opening,
						"syntax-code-delimiter-matched",
					);
					highlights.set(
						pair.closing,
						"syntax-code-delimiter-matched",
					);
				}
			}

			// Highlight unmatched delimiters.
			for (var index of errors) {
				highlights.set(index, "syntax-code-delimiter-error");
			}

			// Return.
			if (highlights.size === 0) return highlighted;

			// Add delimiter styles to the existing syntax-highlighted output.
			let template = document.createElement("template");
			template.innerHTML = highlighted;

			// Create a walker out of a tree.
			let walker = document.createTreeWalker(
				template.content,
				NodeFilter.SHOW_TEXT,
			);
			let textNodes = [];
			while (walker.nextNode()) textNodes.push(walker.currentNode);

			// The sourceOffset.
			let sourceOffset = 0;

			for (var node of textNodes) {
				var text = node.nodeValue;
				var fragment = document.createDocumentFragment();

				for (let i = 0; i < text.length; i++) {
					var className = highlights.get(sourceOffset + i);

					if (className) {
						var span = document.createElement("span");
						span.className = className;
						span.textContent = text[i];
						fragment.appendChild(span);
					} else {
						fragment.appendChild(document.createTextNode(text[i]));
					}
				}

				sourceOffset += text.length;
				node.parentNode.replaceChild(fragment, node);
			}

			// Return them templates
			return template.innerHTML;
		}

		// Highlighting for CSS
		highlightCSS(text) {
			// Escape HTML
			const escapeHTML = this.escapeHTML;

			// Easter egg.
			{
				// CSS tokenizer
				{
					const cssTokens =
						text.match(
							/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@[a-zA-Z_-][\w-]*|#[a-zA-Z0-9_-]+|\.[a-zA-Z0-9_-]+|::?[a-zA-Z-]+|[{}():;,>+~]|[^\s{}():;,>+~]+|\s+/g,
						) || [];

					const cssKeywords =
						window.keywords.find((x) => x.name === "CSS")
							?.keywords || [];

					let braceDepth = 0;
					let selectorMode = true;
					let atRuleMode = false;
					let declarationMode = false;
					let previousMeaningful = "";

					const highlighted = cssTokens
						.map((tok, index) => {
							const next = cssTokens[index + 1] || "";
							const nextMeaningful =
								cssTokens
									.slice(index + 1)
									.find((x) => !/^\s+$/.test(x)) || "";

							// Comments
							if (/^\/\*[\s\S]*\*\/$/.test(tok)) {
								return `<span class="syntax-css-comment">${escapeHTML(tok)}</span>`;
							}

							// Strings
							if (/^(['"]).*\1$/.test(tok)) {
								return `<span class="syntax-css-string">${escapeHTML(tok)}</span>`;
							}

							// Opening brace
							// Opening brace
							if (tok === "{") {
								braceDepth++;
								selectorMode = false;
								atRuleMode = false;
								declarationMode = false;
								previousMeaningful = tok;

								return `<span class="syntax-css-selector-punctuation">${tok}</span>`;
							}

							// Closing brace
							if (tok === "}") {
								braceDepth = Math.max(0, braceDepth - 1);
								selectorMode = true;
								atRuleMode = false;
								declarationMode = false;
								previousMeaningful = tok;

								return `<span class="syntax-css-selector-punctuation">${tok}</span>`;
							}

							// Selector punctuation
							if (/^[,():;>+~]$/.test(tok)) {
								if (tok === ":" && braceDepth > 0) {
									declarationMode = true;
									previousMeaningful = tok;
									return `<span class="syntax-css-selector-punctuation">${tok}</span>`;
								}

								// Commas
								if (tok === ",") {
									if (declarationMode) {
										selectorMode = false;
									} else {
										selectorMode = true;
									}
								}

								if (tok === ">" || tok === "+" || tok === "~") {
									if (!declarationMode) {
										selectorMode = true;
									}
								}

								if (tok === ";") {
									selectorMode = braceDepth === 0;
									atRuleMode = false;
									declarationMode = false;
								}

								previousMeaningful = tok;

								// Return values
								return `<span class="syntax-css-selector-punctuation">${tok}</span>`;
							}

							// At-rules, such as @media and @supports
							if (/^@[a-zA-Z_-][\w-]*$/.test(tok)) {
								selectorMode = true;
								atRuleMode = true;
								previousMeaningful = tok;

								return `<span class="syntax-css-at-rule">${escapeHTML(tok)}</span>`;
							}

							// IDs
							if (/^#[a-zA-Z0-9_-]+$/.test(tok)) {
								const isHexColor =
									/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(
										tok,
									);

								// Hex colors are property values.
								if (!selectorMode) {
									// if not valid hex color, return normal value
									if (!isHexColor) return tok;
									previousMeaningful = tok;

									// Return it!
									return `<span class="syntax-css-number">${escapeHTML(tok)}</span>`;
								}

								// Otherwise, treat the token as an ID selector.
								previousMeaningful = tok;

								return `<span class="syntax-css-id">${escapeHTML(tok)}</span>`;
							}

							// Classes
							if (/^\.[a-zA-Z0-9_-]+$/.test(tok)) {
								previousMeaningful = tok;

								return `<span class="syntax-css-class">${escapeHTML(tok)}</span>`;
							}

							// Pseudo-classes and pseudo-elements
							if (/^:{1,2}[a-zA-Z-]+(?:\([^)]*\))?$/.test(tok)) {
								previousMeaningful = tok;

								return `<span class="syntax-css-pseudo">${escapeHTML(tok)}</span>`;
							}

							// CSS properties
							if (
								braceDepth > 0 &&
								/^[a-zA-Z-]+$/.test(tok) &&
								/^\s*:/.test(next)
							) {
								selectorMode = false;
								previousMeaningful = tok;

								return `<span class="syntax-css-property">${escapeHTML(tok)}</span>`;
							}

							// CSS functions
							if (
								/^(clamp|calc|rgb|rgba|hsl|hsla|var|min|max|url)$/.test(
									tok,
								) &&
								/^\s*\(/.test(next)
							) {
								previousMeaningful = tok;

								return `<span class="syntax-css-function">${escapeHTML(tok)}</span>`;
							}

							// Numbers and hex colors
							if (
								/^-?\d+(\.\d+)?(px|em|rem|ex|ch|vw|vh|vmin|vmax|cm|mm|in|pt|pc|%|s|ms|deg|fr)?$/.test(
									tok,
								) ||
								/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(
									tok,
								)
							) {
								previousMeaningful = tok;

								return `<span class="syntax-css-number">${escapeHTML(tok)}</span>`;
							}

							// HTML-like element selectors
							//
							// This intentionally checks selectorMode instead of
							// requiring the element to be immediately followed by "{",
							// so "main, #delano, .tobymac {" works correctly.
							if (
								selectorMode &&
								!atRuleMode &&
								!declarationMode &&
								/^[a-zA-Z][a-zA-Z0-9-]*$/.test(tok)
							) {
								previousMeaningful = tok;

								// Return token.
								return `<span class="syntax-css-element">${escapeHTML(tok)}</span>`;
							}

							// Keywords
							if (cssKeywords.includes(tok.toLowerCase())) {
								previousMeaningful = tok;

								return `<span class="syntax-css-keyword">${escapeHTML(tok)}</span>`;
							}

							// Default
							previousMeaningful = tok;
							return escapeHTML(tok);
						})
						.join("");

					const endsWithNewline = /\r?\n$/.test(text);
					return highlighted + (endsWithNewline ? "&#8203;" : "");
				}
			}
		}

		// Python highlighting.
		highlightPython(text) {
			const escapeHTML = (value) => this.escapeHTML(value);

			const pythonTokens =
				text.match(
					/#[^\n]*|'''[\s\S]*?'''|"""[\s\S]*?"""|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:0[xob])?[0-9][0-9]*(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?\b|[A-Za-z_][A-Za-z0-9_]*|==|!=|<=|>=|:=|\+=|-=|\*=|\/=|\/\/=|%=|&=|\|=|\^=|>>=|<<=|[-+*/%=&|^~<>!()[\]{},:.@;]|\s+|./g,
				) || [];

			const keywords = new Set([
				"and",
				"as",
				"assert",
				"async",
				"await",
				"break",
				"class",
				"continue",
				"def",
				"del",
				"elif",
				"else",
				"except",
				"False",
				"finally",
				"for",
				"from",
				"global",
				"if",
				"import",
				"in",
				"is",
				"lambda",
				"None",
				"nonlocal",
				"not",
				"or",
				"pass",
				"raise",
				"return",
				"True",
				"try",
				"while",
				"with",
				"yield",
				"match",
				"case",
			]);

			const builtIns = new Set([
				"print",
				"len",
				"range",
				"enumerate",
				"zip",
				"int",
				"float",
				"str",
				"bool",
				"list",
				"tuple",
				"dict",
				"set",
				"open",
				"type",
				"isinstance",
				"super",
				"property",
				"staticmethod",
				"classmethod",
				"Exception",
				"ValueError",
				"TypeError",
			]);

			let highlighted = "";
			let sourceIndex = 0;

			for (let i = 0; i < pythonTokens.length; i++) {
				const token = pythonTokens[i];
				const tokenStart = sourceIndex;
				sourceIndex += token.length;
				const nextMeaningful =
					pythonTokens
						.slice(i + 1)
						.find((value) => !/^\s+$/.test(value)) || "";

				if (token === "@") {
					const lineStart =
						text.lastIndexOf("\n", tokenStart - 1) + 1;
					const lineEnd = text.indexOf("\n", tokenStart);
					const textBeforeAt = text.slice(lineStart, tokenStart);
					const textAfterAt = text.slice(
						tokenStart,
						lineEnd === -1 ? text.length : lineEnd,
					);

					// Supports @staticmethod, @package.decorator,
					// and @decorator(argument="value").
					const decoratorMatch = textAfterAt.match(
						/^@[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*(?:\([^\r\n]*\))?/,
					);

					if (/^\s*$/.test(textBeforeAt) && decoratorMatch) {
						const decorator = decoratorMatch[0];
						const decoratorEnd = tokenStart + decorator.length;

						highlighted += `<span class="syntax-python-decorator">${escapeHTML(decorator)}</span>`;

						// Skip all tokens belonging to the decorator.
						let consumedIndex = i + 1;
						let consumedUntil = tokenStart + token.length; // Start after the @ token.

						while (
							consumedIndex < pythonTokens.length &&
							consumedUntil < decoratorEnd
						) {
							consumedUntil += pythonTokens[consumedIndex].length;
							consumedIndex++;
						}

						i = consumedIndex - 1;
						sourceIndex = decoratorEnd;
						continue;
					}
				}

				// Comments
				if (/^#[^\n]*$/.test(token)) {
					highlighted += `<span class="syntax-python-comment">${escapeHTML(token)}</span>`;
					continue;
				}

				// Triple-quoted and regular strings
				if (
					/^("""[\s\S]*"""|'''[\s\S]*'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')$/.test(
						token,
					)
				) {
					highlighted += `<span class="syntax-python-string">${escapeHTML(token)}</span>`;
					continue;
				}

				// Numbers
				if (
					/^(?:0[xob])?[0-9][0-9]*(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/.test(
						token,
					)
				) {
					highlighted += `<span class="syntax-python-number">${escapeHTML(token)}</span>`;
					continue;
				}

				// Function names
				if (
					/^[A-Za-z_][A-Za-z0-9_]*$/.test(token) &&
					/^\s*\(/.test(nextMeaningful)
				) {
					highlighted += `<span class="syntax-python-function">${escapeHTML(token)}</span>`;
					continue;
				}

				// Class names after `class`
				const previousMeaningful =
					pythonTokens
						.slice(0, i)
						.reverse()
						.find((value) => !/^\s+$/.test(value)) || "";

				if (
					previousMeaningful === "class" &&
					/^[A-Za-z_][A-Za-z0-9_]*$/.test(token)
				) {
					highlighted += `<span class="syntax-python-class">${escapeHTML(token)}</span>`;
					continue;
				}

				// Keywords
				if (keywords.has(token)) {
					highlighted += `<span class="syntax-python-keyword">${escapeHTML(token)}</span>`;
					continue;
				}

				// Built-in names
				if (builtIns.has(token)) {
					highlighted += `<span class="syntax-python-function">${escapeHTML(token)}</span>`;
					continue;
				}

				// Operators
				if (
					/^(==|!=|<=|>=|:=|\+=|-=|\*=|\/=|\/\/=|%=|&=|\|=|\^=|>>=|<<=|[-+*/%=&|^~<>!()[\]{},:.@;])$/.test(
						token,
					)
				) {
					highlighted += `<span class="syntax-python-operator">${escapeHTML(token)}</span>`;
					continue;
				}

				highlighted += escapeHTML(token);
			}

			if (/\r?\n$/.test(text)) {
				highlighted += "&#8203;";
			}

			return highlighted;
		}

		// Highlight markdown.
		highlightMarkdown(text) {
			const escapeHTML = (value) => this.escapeHTML(value);

			const highlightInline = (value) => {
				const pattern =
					/(`+)([^`]*?)\1|(!?)\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)|(\*\*|__)(.+?)\7|(\*|_)(.+?)\9|(~~)(.+?)\11/g;

				let result = "";
				let lastIndex = 0;
				let match;

				while ((match = pattern.exec(value)) !== null) {
					result += escapeHTML(value.slice(lastIndex, match.index));

					const [
						token,
						codeFence,
						codeText,
						imageMark,
						linkText,
						linkURL,
						linkTitle,
						strongMark,
						strongText,
						emphasisMark,
						emphasisText,
						strikeMark,
						strikeText,
					] = match;

					if (codeFence) {
						result += `<span class="syntax-markdown-code">${escapeHTML(token)}</span>`;
					} else if (linkText !== undefined) {
						// Keep links as highlighted source text, not live HTML links.
						result += `<span class="syntax-markdown-link">${escapeHTML(token)}</span>`;
					} else if (strongMark) {
						result += `<span class="syntax-markdown-strong">${escapeHTML(token)}</span>`;
					} else if (emphasisMark) {
						result += `<span class="syntax-markdown-emphasis">${escapeHTML(token)}</span>`;
					} else if (strikeMark) {
						result += `<span class="syntax-markdown-strikethrough">${escapeHTML(token)}</span>`;
					}

					lastIndex = pattern.lastIndex;
				}

				return result + escapeHTML(value.slice(lastIndex));
			};

			const lines = text.split("\n");
			const highlightedLines = [];
			let fence = null;

			for (const line of lines) {
				const openingFence = line.match(/^\s*(`{3,}|~{3,})(.*)$/);

				if (!fence && openingFence) {
					fence = {
						character: openingFence[1][0],
						length: openingFence[1].length,
					};

					highlightedLines.push(
						`<span class="syntax-markdown-code-fence">${escapeHTML(line)}</span>`,
					);
					continue;
				}

				if (fence) {
					highlightedLines.push(
						`<span class="syntax-markdown-code">${escapeHTML(line)}</span>`,
					);

					const closingFence = line.match(/^\s*(`+|~+)\s*$/);
					if (
						closingFence &&
						closingFence[1][0] === fence.character &&
						closingFence[1].length >= fence.length
					) {
						fence = null;
					}

					continue;
				}

				const heading = line.match(/^(\s{0,3})(#{1,6})(\s+)(.*)$/);
				if (heading) {
					highlightedLines.push(
						escapeHTML(heading[1]) +
							`<span class="syntax-markdown-heading">${escapeHTML(heading[2])}</span>` +
							escapeHTML(heading[3]) +
							`<span class="syntax-markdown-heading">${highlightInline(heading[4])}</span>`,
					);
					continue;
				}

				if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
					highlightedLines.push(
						`<span class="syntax-markdown-rule">${escapeHTML(line)}</span>`,
					);
					continue;
				}

				const quote = line.match(/^(\s{0,3})(>+)(\s?)(.*)$/);
				if (quote) {
					highlightedLines.push(
						escapeHTML(quote[1]) +
							`<span class="syntax-markdown-quote">${escapeHTML(quote[2])}</span>` +
							escapeHTML(quote[3]) +
							`<span class="syntax-markdown-quote">${highlightInline(quote[4])}</span>`,
					);
					continue;
				}

				const list = line.match(/^(\s*)([-+*]|\d+[.)])(\s+)(.*)$/);
				if (list) {
					highlightedLines.push(
						escapeHTML(list[1]) +
							`<span class="syntax-markdown-list">${escapeHTML(list[2])}</span>` +
							escapeHTML(list[3]) +
							`<span class="syntax-markdown-list">${highlightInline(list[4])}</span>`,
					);
					continue;
				}

				highlightedLines.push(highlightInline(line));
			}

			const highlighted = highlightedLines.join("\n");
			return highlighted + (/\r?\n$/.test(text) ? "&#8203;" : "");
		}

		// Highlight C++
		highlightCPP(text) {
			const escapeHTML = (value) => this.escapeHTML(value);

			// C++ keywords.
			const keywords =
				window.keywords.find((x) => x.name === "Cpp")?.keywords || [];

			const types = new Set([
				"bool",
				"char",
				"char8_t",
				"char16_t",
				"char32_t",
				"double",
				"float",
				"int",
				"long",
				"short",
				"signed",
				"unsigned",
				"void",
				"wchar_t",
				"size_t",
				"ptrdiff_t",
				"intptr_t",
				"uintptr_t",
				"string",
				"vector",
				"map",
				"set",
			]);

			// Token pattern for C++.
			const tokenPattern =
				/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|#[^\r\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?:0[xX][0-9A-Fa-f]+|0[bB][01]+|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?)(?:[uUlLfF]{0,3})?\b|[A-Za-z_][A-Za-z0-9_]*|::|->|<<=?|>>=?|<=|>=|==|!=|\+\+|--|&&|\|\||[-+*/%&|^!~<>=?:.]|[()[\]{},;]|\r\n|\r|\n|\s+|./g;

			const tokens = text.match(tokenPattern) || []; // Tokenize the input text
			let result = ""; // Result
			let previousMeaningful = ""; // Was it a meaningful token? (not whitespace, newline, or comment)

			for (let i = 0; i < tokens.length; i++) {
				const token = tokens[i];
				const nextMeaningful =
					tokens
						.slice(i + 1)
						.find(
							(value) =>
								!/^\s+$/.test(value) &&
								value !== "\r" &&
								value !== "\n",
						) || "";

				if (
					/^\/\*[\s\S]*\*\/$/.test(token) ||
					/^\/\/[^\r\n]*$/.test(token)
				) {
					result += `<span class="syntax-cpp-comment">${escapeHTML(token)}</span>`;
					continue;
				}

				if (/^#[^\r\n]*$/.test(token)) {
					result += `<span class="syntax-cpp-preprocessor">${escapeHTML(token)}</span>`;
					continue;
				}

				if (/^"(?:\\.|[^"\\])*"$/.test(token)) {
					result += `<span class="syntax-cpp-string">${escapeHTML(token)}</span>`;
					continue;
				}

				if (/^'(?:\\.|[^'\\])*'$/.test(token)) {
					result += `<span class="syntax-cpp-char">${escapeHTML(token)}</span>`;
					continue;
				}

				if (
					/^(?:0[xX][0-9A-Fa-f]+|0[bB][01]+|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?)(?:[uUlLfF]{0,3})?$/.test(
						token,
					)
				) {
					result += `<span class="syntax-cpp-number">${escapeHTML(token)}</span>`;
					continue;
				}

				if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(token)) {
					if (keywords.includes(token)) {
						result += `<span class="syntax-cpp-keyword">${escapeHTML(token)}</span>`;
					} else if (types.has(token)) {
						result += `<span class="syntax-cpp-type">${escapeHTML(token)}</span>`;
					} else if (
						previousMeaningful === "class" ||
						previousMeaningful === "struct" ||
						previousMeaningful === "enum"
					) {
						result += `<span class="syntax-cpp-class">${escapeHTML(token)}</span>`;
					} else if (/^\s*\(/.test(nextMeaningful)) {
						result += `<span class="syntax-cpp-function">${escapeHTML(token)}</span>`;
					} else {
						result += escapeHTML(token);
					}

					previousMeaningful = token;
					continue;
				}

				if (
					/^(::|->|<<=?|>>=?|<=|>=|==|!=|\+\+|--|&&|\|\||[-+*/%&|^!~<>=?:.]$)/.test(
						token,
					)
				) {
					result += `<span class="syntax-cpp-operator">${escapeHTML(token)}</span>`;
				} else if (/^[()[\]{},;]$/.test(token)) {
					result += `<span class="syntax-cpp-punctuation">${escapeHTML(token)}</span>`;
				} else {
					result += escapeHTML(token);
				}

				if (!/^\s+$/.test(token) && token !== "\r" && token !== "\n") {
					previousMeaningful = token;
				}
			}

			return result + (/\r?\n$/.test(text) ? "&#8203;" : "");
		}

		// Highlight JavaScript.
		highlightJavaScript(text) {
			let escapeHTML = (value) => this.escapeHTML(value);
			let language = this.getLanguage();
			let mode = language.mode;

			let words =
				window.keywords.find((entry) => entry.name === "JavaScript") ||
				{};

			let definers = new Set(words.definers || []);
			let operatorKeywords = new Set(words.operatorKeywords || []);
			let reserved = new Set(words.reserved || []);
			let nativeClasses = new Set(words.nativeClasses || []);
			let nativeObjects = new Set(words.nativeObjects || []);
			let special = new Set(words.special || []);
			let memberValues = new Set(words.memberValues || []);
			let commonFunctions = new Set(words.commonFunctions || []);
			let booleans = new Set(words.booleans || []);

			let modeFunctions = new Set(
				(words.modes && mode && words.modes[mode]) || [],
			);

			let symbolOperators = new Set([
				"...",
				">>>=",
				"===",
				"!==",
				"**=",
				"&&=",
				"||=",
				"??=",
				"<<=",
				">>=",
				">>>",
				"=>",
				"==",
				"!=",
				"<=",
				">=",
				"++",
				"--",
				"**",
				"&&",
				"||",
				"??",
				"?.",
				"<<",
				">>",

				// Single-character operators and punctuation
				"+",
				"-",
				"*",
				"/",
				".",
				"%",
				"@",
				"~",
				"&",
				"|",
				"^",
				"<",
				">",
				"!",
				"?",
				":",
				"=",
				"(",
				")",
				"[",
				"]",
				"{",
				"}",
				",",
				";",
			]);

			// Pattern of tokens
			let tokenPattern =
				/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|`(?:\\.|[^`])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|0[xX][0-9A-Fa-f]+n?|0[bB][01]+n?|0[oO][0-7]+n?|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?n?|[A-Za-z_$][A-Za-z0-9_$]*|\.\.\.|>>>=|===|!==|\*\*=|&&=|\|\|=|\?\?=|<<=|>>=|>>>|=>|==|!=|<=|>=|\+\+|--|\*\*|&&|\|\||\?\?|\?\.|<<|>>|[+\-*\/.%@~&|^<>!=?:=()[\]{};,]|\r\n|\r|\n|\s+|./g;

			// Important variables such as previousMeaningful, parameterNames, and collectingParameters are used to track the context of the code being highlighted. The function iterates through each token, applying appropriate syntax highlighting based on its type (e.g., comments, strings, numbers, keywords, operators). The final result is a string of HTML with span elements that have classes corresponding to the syntax type, which can be styled with CSS for visual differentiation.
			let tokens = text.match(tokenPattern) || [];
			let result = "";
			let previousMeaningful = "";
			let parameterPositions = new Set();

			var parameterPattern =
				/\bfunction(?:\s+[A-Za-z_$][A-Za-z0-9_$]*)?\s*\(([^)]*)\)|\(([^(){}]*?)\)\s*=>|(?:^|[=,:;]\s*|[=(]\s*)([A-Za-z_$][A-Za-z0-9_$]*)\s*=>/gm;

			// Find parameter names in function definitions and arrow functions
			for (var match of text.matchAll(parameterPattern)) {
				var parameterText = match[1] ?? match[2] ?? match[3] ?? "";

				let parameterOffset =
					match.index + match[0].indexOf(parameterText);

				for (var nameMatch of parameterText.matchAll(
					/[A-Za-z_$][A-Za-z0-9_$]*/g,
				)) {
					parameterPositions.add(parameterOffset + nameMatch.index);
				}
			}
			let collectingParameters = false;

			// Source Offset
			let sourceOffset = 0;

			for (let i = 0; i < tokens.length; i++) {
				let token = tokens[i];
				const tokenStart = sourceOffset; // A placeholder of sourceOffset.
				sourceOffset += token.length; // Keep adding to the offset.

				let previous = previousMeaningful;
				let next =
					tokens
						.slice(i + 1)
						.find(
							(value) =>
								!/^\s+$/.test(value) &&
								value !== "\r" &&
								value !== "\n",
						) || "";

				// Check if the token is a slash, which could indicate the start of a regular expression literal.
				if (token === "/") {
					// Words or operators a RegExponent can start after.
					var regexCanStartAfter = new Set([
						"",
						"(",
						"[",
						"{",
						"=",
						":",
						",",
						";",
						"!",
						"?",
						"&&",
						"||",
						"=>",
						"return",
						"case",
						"throw",
						"typeof",
					]);

					// Check to see if the previous meaningful token allows for a regex literal to start after it.
					var canStartRegex =
						regexCanStartAfter.has(previousMeaningful);

					if (canStartRegex) {
						let scan = tokenStart + 1;
						let escaped = false;
						let inCharacterClass = false;
						let closingSlash = -1;

						// Loop through the text to find the closing slash of the regex literal, taking into account escaped characters and character classes.
						while (
							scan < text.length &&
							!/[\r\n]/.test(text[scan])
						) {
							let character = text[scan];

							// Types of regs.
							if (escaped) {
								escaped = false;
							} else if (character === "\\") {
								escaped = true;
							} else if (character === "[") {
								inCharacterClass = true;
							} else if (character === "]") {
								inCharacterClass = false;
							} else if (character === "/" && !inCharacterClass) {
								closingSlash = scan;
								break;
							}

							// Continue scanning.
							scan++;
						}

						if (closingSlash !== -1) {
							let regexEnd = closingSlash + 1;

							// Include regex flags, such as g, i, and m.
							while (/[A-Za-z]/.test(text[regexEnd] || "")) {
								regexEnd++;
							}

							result +=
								`<span class="syntax-js-regex">` +
								`${escapeHTML(text.slice(tokenStart, regexEnd))}` +
								`</span>`;

							// Skip the tokens already covered by this regex literal.
							while (
								i + 1 < tokens.length &&
								sourceOffset < regexEnd
							) {
								// Continue the loop.
								i++;

								// Update the source offset to reflect the length of the token.
								sourceOffset += tokens[i].length;
							}

							previousMeaningful = "regex";
							continue;
						}
					}

					// If it isn't a regex literal, it's the division operator.
					result += `<span class="syntax-js-operator">${escapeHTML(token)}</span>`;
					previousMeaningful = "/";
					continue;
				}
				// Block and line comments
				if (
					/^\/\*[\s\S]*?\*\/$/.test(token) ||
					/^\/\/[^\r\n]*$/.test(token)
				) {
					result += `<span class="syntax-js-comment">${escapeHTML(token)}</span>`;
					continue;
				}

				// Quoted strings
				if (
					/^"(?:\\.|[^"\\])*"$/.test(token) ||
					/^'(?:\\.|[^'\\])*'$/.test(token)
				) {
					result += `<span class="syntax-js-string">${escapeHTML(token)}</span>`;
					continue;
				}

				// Template literals
				if (/^`(?:\\.|[^`])*`$/.test(token)) {
					result += this.#highlightJavaScriptTemplate(token);
					continue;
				}

				// Regular-expression literals
				if (/^\/(?:\\.|[^/\\\r\n])+\/[dgimsuvy]*$/.test(token)) {
					result += `<span class="syntax-js-regex">${escapeHTML(token)}</span>`;
					continue;
				}

				// Numeric literals
				if (
					/^(?:0[xX][0-9A-Fa-f]+n?|0[bB][01]+n?|0[oO][0-7]+n?|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?n?)$/.test(
						token,
					)
				) {
					result += `<span class="syntax-js-number">${escapeHTML(token)}</span>`;
					continue;
				}

				if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(token)) {
					if (definers.has(token)) {
						result += `<span class="syntax-js-definer">${escapeHTML(token)}</span>`;
					} else if (operatorKeywords.has(token)) {
						result += `<span class="syntax-js-operator-keyword">${escapeHTML(token)}</span>`;
					} else if (reserved.has(token)) {
						result += `<span class="syntax-js-reserved">${escapeHTML(token)}</span>`;
					} else if (nativeClasses.has(token)) {
						result += `<span class="syntax-js-native-class">${escapeHTML(token)}</span>`;
					} else if (nativeObjects.has(token)) {
						result += `<span class="syntax-js-native-object">${escapeHTML(token)}</span>`;
					} else if (special.has(token)) {
						result += `<span class="syntax-js-special">${escapeHTML(token)}</span>`;
					} else if (booleans.has(token)) {
						result += `<span class="syntax-js-boolean">${escapeHTML(token)}</span>`;
					} else if (modeFunctions.has(token)) {
						result += `<span class="syntax-js-mode-function">${escapeHTML(token)}</span>`;
					} else if (parameterPositions.has(tokenStart)) {
						result += `<span class="syntax-js-parameter">${escapeHTML(token)}</span>`;
					} else if (
						memberValues.has(token) &&
						(previous === "." || previous === "?.")
					) {
						result += `<span class="syntax-js-member-value">${escapeHTML(token)}</span>`;
					} else if (
						commonFunctions.has(token) &&
						/^\s*\(/.test(next)
					) {
						result += `<span class="syntax-js-common-function">${escapeHTML(token)}</span>`;
					} else {
						result += escapeHTML(token);
					}

					previousMeaningful = token;
					continue;
				}

				// Symbol operators
				if (symbolOperators.has(token)) {
					result += `<span class="syntax-js-operator">${escapeHTML(token)}</span>`;
				} else if (/^[()[\]{},;]$/.test(token)) {
					result += `<span class="syntax-js-punctuation">${escapeHTML(token)}</span>`;
				} else {
					result += escapeHTML(token);
				}

				if (!/^\s+$/.test(token) && token !== "\r" && token !== "\n") {
					previousMeaningful = token;
				}
			}

			// The result.
			return result + (/\r?\n$/.test(text) ? "&#8203;" : "");
		}

		// Highlight text according to language
		highlight() {
			// Return language
			let n = this.getLanguage();

			// Editor Text Editor
			let ta = this.editor.querySelector(".henry-editor-content");

			// Editor Overlay
			let overlay = this.editor.querySelector(".henry-editor-overlay");

			// Do nothing if no overlay
			if (!ta || !overlay) return;

			// Escape text before placing it into innerHTML
			const escapeHTML = (text) => {
				return text.replace(
					/[&<>"]/g,
					(character) =>
						({
							"&": "&amp;",
							"<": "&lt;",
							">": "&gt;",
							'"': "&quot;",
						})[character],
				);
			};

			// For language types
			switch (n.lang) {
				// JSON
				case "json": {
					// JSON tokenizer
					let jsonTokens =
						ta.value.match(
							/"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b|[{}\[\]:,]|\s+|./g,
						) || [];

					let jsonHighlighted = jsonTokens
						.map((token, index) => {
							// Strings
							if (/^"(?:\\.|[^"\\])*"$/.test(token)) {
								let next = jsonTokens[index + 1] || "";

								// JSON keys are strings followed by a colon
								if (/^\s*:/.test(next)) {
									return `<span class="syntax-json-key">${escapeHTML(token)}</span>`;
								}

								return `<span class="syntax-json-string">${escapeHTML(token)}</span>`;
							}

							// Numbers
							if (
								/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(token)
							) {
								return `<span class="syntax-json-number">${token}</span>`;
							}

							// Booleans
							if (/^(true|false)$/.test(token)) {
								return `<span class="syntax-json-boolean">${token}</span>`;
							}

							// Null
							if (token === "null") {
								return `<span class="syntax-json-null">${token}</span>`;
							}

							// Punctuation
							if (/^[{}\[\]:,]$/.test(token)) {
								return `<span class="syntax-json-punctuation">${token}</span>`;
							}

							// Everything else
							return escapeHTML(token);
						})
						.join("");

					// Render into overlay
					const endsWithNewline = /\r?\n$/.test(ta.value);
					overlay.innerHTML =
						this.highlightCodeDelimiters(
							jsonHighlighted,
							ta.value,
							ta.selectionStart,
							"json",
						) + (endsWithNewline ? "&#8203;" : "");

					break;
				}
				case "css": {
					overlay.innerHTML = this.highlightCodeDelimiters(
						this.highlightCSS(ta.value),
						ta.value,
						ta.selectionStart,
						"css",
					);
					break;
				}
				case "html": {
					/*
					 * Highlight the inside of one complete HTML tag.
					 *
					 * Example:
					 * <div class="card" id='main'>
					 */
					const highlightTag = (tag) => {
						let result = "";
						let index = 0;

						const span = (className, value) =>
							`<span class="${className}">${escapeHTML(value)}</span>`;

						// Opening <
						if (tag[index] === "<") {
							result += span("syntax-html-punctuation", "<");
							index++;
						}

						// Closing-tag slash
						if (tag[index] === "/") {
							result += span("syntax-html-punctuation", "/");
							index++;
						}

						// Tag name
						const tagName = tag
							.slice(index)
							.match(/^[A-Za-z][A-Za-z0-9:-]*/);

						if (tagName) {
							result += span("syntax-html-tag", tagName[0]);
							index += tagName[0].length;
						}

						// Attributes and closing punctuation
						while (index < tag.length) {
							const remaining = tag.slice(index);

							// Closing >
							if (remaining[0] === ">") {
								result += span("syntax-html-punctuation", ">");
								index++;
								continue;
							}

							// Self-closing /
							if (remaining[0] === "/") {
								result += span("syntax-html-punctuation", "/");
								index++;
								continue;
							}

							// Whitespace inside the tag
							const whitespace = remaining.match(/^\s+/);

							if (whitespace) {
								result += escapeHTML(whitespace[0]);
								index += whitespace[0].length;
								continue;
							}

							// Attribute name
							const attribute = remaining.match(
								/^[A-Za-z_:][A-Za-z0-9:_.-]*/,
							);

							if (attribute) {
								result += span(
									"syntax-html-attr",
									attribute[0],
								);
								index += attribute[0].length;
								continue;
							}

							// Equals sign
							if (remaining[0] === "=") {
								result += span("syntax-html-punctuation", "=");
								index++;
								continue;
							}

							// Quoted attribute value
							const string = remaining.match(
								/^"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/,
							);

							if (string) {
								result += span("syntax-html-string", string[0]);
								index += string[0].length;
								continue;
							}

							// Fallback for unexpected characters
							result += escapeHTML(remaining[0]);
							index++;
						}

						return result;
					};

					// The matching pair.
					const matchingPair = EditorAPI.findMatchingHTMLTags(
						ta.value,
						ta.selectionStart,
					);

					// The set of starting indices of tags that have errors.
					const errorStarts = EditorAPI.findHTMLTagErrors(ta.value);

					// Check whether a tag is part of the matching pair or has an error, and wrap it in the appropriate span.
					const highlightTagWithMatch = (tag, sourceStart) => {
						const highlightedTag = highlightTag(tag);

						if (errorStarts.has(sourceStart)) {
							return `<span class="syntax-html-tag-error">${highlightedTag}</span>`;
						}

						const isMatchingTag =
							matchingPair &&
							(matchingPair.opening.start === sourceStart ||
								matchingPair.closing.start === sourceStart);

						return isMatchingTag
							? `<span class="syntax-html-tag-matched">${highlightedTag}</span>`
							: highlightedTag;
					};

					const htmlHighlighted = ta.value.replace(
						/<!--[\s\S]*?-->|<!DOCTYPE\b[^>]*>|<script\b[^>]*>[\s\S]*?(?:<\/script\s*>|$)|<sass-script\b[^>]*>[\s\S]*?(?:<\/sass-script\s*>|$)|<(?:style|sass-style|style-sass)\b[^>]*>[\s\S]*?<\/(?:style|sass-style|style-sass)\s*>|<\/?[A-Za-z][A-Za-z0-9:-]*(?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*)?\/?>|[^<]+|</gi,
						(token, tokenStart) => {
							// HTML comments
							if (/^<!--[\s\S]*?-->$/.test(token)) {
								return `<span class="syntax-html-comment">${escapeHTML(token)}</span>`;
							}

							// DOCTYPE
							if (/^<!DOCTYPE\b/i.test(token)) {
								return `<span class="syntax-html-doctype">${escapeHTML(token)}</span>`;
							}

							// Style blocks
							if (
								/^<(?:style|sass-style|style-sass)\b/i.test(
									token,
								)
							) {
								let openingMatch = token.match(
									/^<(?:style|sass-style|style-sass)\b[^>]*>/i,
								);
								let closingMatch = token.match(
									/<\/(?:style|sass-style|style-sass)\s*>$/i,
								);

								// A block is complete only when both tags are present.
								if (openingMatch && closingMatch) {
									let openingTag = openingMatch[0];
									let closingTag = closingMatch[0];

									let cssText = token.slice(
										openingTag.length,
										token.length - closingTag.length,
									);

									let cssStart =
										tokenStart + openingTag.length;
									let highlightedCSS =
										this.highlightCodeDelimiters(
											this.highlightCSS(cssText),
											cssText,
											ta.selectionStart - cssStart,
											"css",
										);

									return (
										highlightTagWithMatch(
											openingTag,
											tokenStart,
										) +
										highlightedCSS +
										highlightTagWithMatch(
											closingTag,
											closingTagStart,
										)
									);
								}

								// While you're still typing the opening tag, treat it as HTML.
								return highlightTagWithMatch(token, tokenStart);
							}

							// Script blocks
							if (/^<(?:script|sass-script)\b/i.test(token)) {
								const openingMatch = token.match(
									/^<(?:script|sass-script)\b[^>]*>/i,
								);

								// If we be havin' an opening tag, we can try to find the closing tag and highlight the JavaScript in between.
								if (openingMatch) {
									// Important lets, like openingTag and tagName, are used to extract the tag name from the opening tag and construct a regex pattern to find the corresponding closing tag. The codeEnd variable determines where the JavaScript code ends, either at the closing tag or at the end of the token if no closing tag is found. The highlighted variable combines the highlighted opening tag, the highlighted JavaScript code, and, if present, the highlighted closing tag. Finally, this highlighted string is returned for rendering in the overlay.
									let openingTag = openingMatch[0];
									let tagName = openingTag.match(
										/^<([A-Za-z][A-Za-z0-9-]*)/,
									)[1];
									let closingPattern = new RegExp(
										`<\\/${tagName}\\s*>$`,
										"i",
									);
									let closingMatch =
										token.match(closingPattern);

									let codeEnd = closingMatch
										? token.length - closingMatch[0].length
										: token.length;

									let javascript = token.slice(
										openingTag.length,
										codeEnd,
									);

									let javascriptStart =
										tokenStart + openingTag.length;
									let highlightedJavaScript =
										this.highlightCodeDelimiters(
											this.highlightJavaScript(
												javascript,
											),
											javascript,
											ta.selectionStart - javascriptStart,
											"javascript",
										);

									let highlighted =
										highlightTagWithMatch(
											openingTag,
											tokenStart,
										) + highlightedJavaScript;

									return highlighted;
								}
							}

							// Normal HTML tags
							if (
								/^<\/?[A-Za-z]/.test(token) &&
								/\/?>$/.test(token)
							) {
								return highlightTagWithMatch(token, tokenStart);
							}

							// Ordinary text
							return escapeHTML(token);
						},
					);

					const endsWithNewline = /\r?\n$/.test(ta.value);
					overlay.innerHTML =
						htmlHighlighted + (endsWithNewline ? "&#8203;" : "");

					break;
				}
				case "python": {
					overlay.innerHTML = this.highlightCodeDelimiters(
						this.highlightPython(ta.value),
						ta.value,
						ta.selectionStart,
						"python",
					);
					break;
				}
				case "markdown": {
					overlay.innerHTML = this.highlightMarkdown(ta.value);
					break;
				}
				case "cpp": {
					overlay.innerHTML = this.highlightCodeDelimiters(
						this.highlightCPP(ta.value),
						ta.value,
						ta.selectionStart,
						"cpp",
					);
					break;
				}
				case "javascript":
				case "js": {
					overlay.innerHTML = this.highlightCodeDelimiters(
						this.highlightJavaScript(ta.value),
						ta.value,
						ta.selectionStart,
						"javascript",
					);
					break;
				}
			}
		}

		//  Updates the language.
		setLanguage(language) {
			this.editor.dataset.language = language;
			this.setup();
			this.renderOverlay();
		}
	};
}
