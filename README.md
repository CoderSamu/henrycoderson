<img width="400" height="400" alt="image" src="https://github.com/user-attachments/assets/905f3927-7f25-4872-b0ba-daf840ec1c44" />

# Henry Coderson KA Repositories

## THANK YOU

Thank you for using Version 1.41.1 of the Henry Coderson KA Repositories, available on GitHub for free. I appreciate the people—coders, designers, or just plain people interested in web design—and the commitments they make to this code, as well as the feedback they provide. You can always get notified for more awesome projects by subscribing to me, Henry Coderson, at Khan Academy once the subpage is finished, that is!

## DISCLAIMERS

* This webpage is distributed under the Apache License 2.0. This license permits the reproduction, modification, distribution, and commercialization of this code. However, this applies to code in *this* repository only. AllentownCoder (Previously CoderSamu) once owned this account, has given it to me for free, and I have modified various features on the account and added many repositories. I went from the GNU General Public License v3.0 to the Apache License 2.0 to escape the tight share-alike license rule.
* The CodePuter Company, a solo project by AllentownCoder, has given me access to their license, the CodePuter License. It is much more strict and prohibits rights that the Apache License doesn't. For the sake of the Khan Academy community, I will keep these specific files I release on *this* GitHub account under an open-source license because if I didn't, Khan Academy users would lack the right to use that code themselves, which I wouldn't want. This repository was specifically made *for* coders on Khan Academy. My other repositories (Apps, games, etc.) will be published under the CodePuter License.

## INTRODUCTION

Welcome to the Henry Coderosn Khan Academy Repositories! This specific repository is for the Khan Academy Community, providing a dozen or more APIs to help coders code without actually having to code :). The Page, HTMLCarousel, and Editor APIs are now available in this version of the repository at no cost. 

What I'm planning on next is jscanvas.js, a JavaScript branch that I hope will provide more features than the current Processing.js. It'll actually provide both 2D and 3D features in one breath, along with new functions Khan Academy—and the world—has never seen. That, along with the GIFPlayerAPI (*an API intended to allow playing combined GIFs on KA in a video-like format*), will be released in the first package: Version two! 

#### UNITED STATES OUTLINES

![Image of California](statesofcorn.png)

As you may know, I've been working on several states. When I finished this third version of the README, I had finished 11 states. The following list orders them by the date of creation.

* **October/November**
  * New Mexico
  * Arizona
* **November/December**
  * Nevada
  * Utah
  * Colorado
  * Wyoming
  * California
  * Oregon
  * Idaho
* **December/January (2026-27)**
  * Washington
  * Oklahoma

Texas is next. Until I release the official project, you can check out my state progress [here](https://www.khanacademy.org/computer-programming/united-states-interactive-pjs-map-wipdontvoteyet/6591151908700160)!

##### Details

All states I've done so far are full scalable and resizable, meaning you can alter their axises, width, and height (Note you *probably* shouldn't modify the widths or heights too much—they'll appear malformed! I'll provide the state's aspect ratios later on). You can color them whatever you want, and can turn on the text feature (it displays major cities.) You should notice that my first irregular states (Arizona, Nevada) aren't as fine-detailed as the mid-timers (California/Oregon) and the recent ones (Washington/Oklahoma). 

All the states so far, except Idaho, keep their vertices within their wrapped function using the trackedShape function. Here it is for you.

```JavaScript
// Tracks shapes and beziers by storing them in vertices.
var trackedShape = function(owner, x, y, w, h) {
    // Caching
    var cacheKey = [x, y, w, h].join(",");
    var needsBake = !owner.vertices || owner._cacheKey !== cacheKey;

    // Caching
    if (needsBake) {
        owner.vertices = [];
        owner._cacheKey = cacheKey;
    }

    // Last point drawn and how many bezier steps to take
    var lastPoint = null;
    var curveSteps = 12; 

    return {
        vertex: function(px, py) {
            // Throw error if arguments are missing.
            if (arguments.length < 2) {
                throw { message: "Somethin be wrong with that nasty code, be we not sure what." };
            }
          
            // When needed.
            if (needsBake) {
                owner.vertices.push([px, py]);
            }
          
            // Draw
            lastPoint = [px, py];
            vertex(px, py);
        },

        bezierVertex: function(cx1, cy1, cx2, cy2, px, py) {
            // If no starting vertex, oops.
            if (!lastPoint) {
                throw { message: "OH MY STINKIN' POTATOES! A Bézier curve needs a starting vertex." };
            }
          
            // If all arguments aren't here.
            if (arguments.length < 6){
                throw ({
                    message: "LOOKS LIKE YOU AREN'T USING THIS FUNCTION RIGHT."
                });
            }

            // Always draw the true smooth Bézier curve
            bezierVertex(cx1, cy1, cx2, cy2, px, py);

            // Only sample points into owner.vertices when baking
            if (needsBake) {
                var x0 = lastPoint[0];
                var y0 = lastPoint[1];

                for (var step = 1; step <= curveSteps; step++) {
                    var t = step / curveSteps;
                    var u = 1 - t;
                    var u2 = u * u;
                    var t2 = t * t;

                    var bx = u2 * u * x0 + 3 * u2 * t * cx1 + 3 * u * t2 * cx2 + t2 * t * px;
                    var by = u2 * u * y0 + 3 * u2 * t * cy1 + 3 * u * t2 * cy2 + t2 * t * py;

                    owner.vertices.push([bx, by]);
                }
            }

            // The last point
            lastPoint = [px, py];
        }
    };
};
```

That function stores all vertices in a local array of an Object, which in this case is the function's `this` property. Here's an example of how you would use one of my functions (The `States` Object is there for clarity.)

```JavaScript
var States = (function(){
    States = function(){
        this.washignton = function(X, Y, W, H, c, t){
            /* ... */
        }
    };
    return States;
})();

var __handler = new States();
var WA = new __handler.washignton(200, 200);

// Loop
draw = function() {
    background(211, 213, 121)
    WA.display();
    // You can use WA.x, WA.y, WA.w or WA.h to alter the state's dimensions and axises.
};
```

This section of the README is still young. Stay tuned for more! Remember, you're always allowed to contact [videoboy111@outlook.com](mailto:videoboy111@outlook.com)

## APIs

Below are the list of APIs included in this repository. When the full thing is released, I'll organize them by file, not API.

### PageAPI

The PageAPI allows you to manage multiple pages within a single URL. Although the CSS styling and the HTML structure are up to you, the API sets up the foundation. The _host_, preferably a main tag, holds all the page div elements, which must have the class .html-page. There are four functions in the PageAPI class as of version 1.0.0: create, activate, remove, and modify. Each of these functions allows you to handle your pages with ease.

The create function allows you to create a new page element, using either raw text or plain HTML. It takes two parameters: *content*, which is the content of the new page, and *type*, which determines whether you'll use innerHTML ("html") or textContent ("text"). It will add a page at the end of the page list in a consecutive manner, and the feature to decide where to place the page in terms of index is currently unavailable in this version.

The activate function activates a page, hiding all other pages to switch to the desired page. It takes one argument, *id*, which automatically switches to number or ID (HTML ID Attribute) modes, so you don't have to worry about adding a second argument. It works just like other page switchers, except all pages must have the host specified in the constructor.

The remove function removes a desired page, deleting the page whole instead of merely hiding it. Similar to activate, it takes one parameter, *id*, which also automatically switches depending on the argument's type. **REMEMBER**: Once a page is deleted, it cannot be retrieved unless the webpage or website is reloaded.

Finally, there is a modify function. It takes two parameters, but it differs from the create function. It has an automatic *id* parameter and a *content* parameter that only accepts HTML, as textContent isn't supported in this current version. Any code applied will remain permanent to the page unless the page is reloaded, deleted, or shifted in index.

### HTMLCarousel API

#### DISCLAIMER

Remember to use the CSS styling with this API!!

#### Intro

This API was released on August 27th, 2026. The API features various functions that allow you to set up a full carousel with buttons, auto-slide, and touchscreen support. The API comes with generic features, such as the ability to create, modify, and remove whole carousels. But that is not all! This function was specifically designed with Khan Academy coders in mind, creating a class that can still be used in the KA sandbox without triggering any SyntaxErrors.

#### Constructor

The constructor takes one required argument and two optional arguments. The first is **carousel**, which is the required argument. It must be a carousel (.html-carousel), and not doing so will result in a TypeError. The other two arguments, **track** and *sets*** are optional, but will save you time when using HTMLCarousel functions that require these arguments.

#### `create`

The first function provided is the create function. This function is static, meaning it must be called as HTMLCarousel.create() instead of a new HTMLCarousel instance. It takes three arguments: **parent**, **slides**, and **options** (The options feature is unavailable and will be implemented in future versions).

This function creates an entirely new carousel, with the **parent** argument being the `Element` into which the carousel will be inserted. The **slides** parameter is an `Array` that contains objects that are structured like this:
`{     backgroundImage: "https://path.to.media/the.media.url.png",     headerImage: "https://path.to.media/the.media.url.gif",     title: "Lorem Ipsum!",     body: "It's-a me, a-Cookie." }`. This must be the format they are in, or else the feature won't work properly.

The options feature, however, is not available and won't be available until another release or two.

#### `modify`

The modify function is not static, and it modifies a carousel using the same slides method as `HTMLCarousel.prototype.create`. However, it takes a carousel parameter as well, which must be a carousel element and won't be accepted if invalid. The carousel property is optional; however, it is required if you don't want to use the same carousel as the constructor's carousel argument.

#### `remove`

The remove function removes a desired carousel, but it's worth noting that the function will remove the constructor's carousel if no carousel argument is specified. The carousel argument in both the remove and modify functions is structured with a flexible acceptance system. It gives you the choice to use a carousel `Element`, a carousel by a `NodeList` or `HTMLCollection` index, or the HTML ID of a carousel.

#### `deleteSet`

This function removes a set, and it requires two arguments (`set`, `carousel`). The `set` argument must be an index number or an `Element`; the function does not allow the HTML ID option. This function works by removing the set from the `carousel`'s track, but this carousel can only be an Element.

#### `slide`, `loop`, and `timeout`

These three functions control the actual movement of the carousel! The slide function takes two parameters: `carousel` (optional, but required if you don't want the constructor `carousel`) and `dir` (left or right; default is right). This function slides the carousel to a page prior to or after the current page, using smooth transform and transition CSS properties for a professional display.

The loop function handles the actual automatic slideshow movement. This uses `requestAnimationFrame`, because I have KA coders in mind! `setTimeout` leaks everywhere, but in KA, even more so! This avoids all that, plus it uses `performance.now()`, another hack technique. It requires only a `carousel` argument, which, like most of the others, defaults to the constructor carousel if not specified. Its buddy, the `timeout` function, takes a delay parameter, which is 10000 milliseconds by default. 

#### `configure`

This is an object that contains two functions that set up required or optional UI features. The required one is `configure.buttons`, which controls the buttons and the click handlers. The optional features are in `UserInteraction`, which contains both the touchscreen support for mobile phones and the pause-on-hover feature that prevents the carousel from getting dizzy.

## EditorAPI

### DISCLAIMER

You should use the [CSS stylesheets](editor-api-v1.2.css) with the EditorAPI! This ensures that you're getting the right outcomes. Because jsDelivr stylesheets don't work through Khan Academy's filters, you should paste the CDN code along with this font list:

```HTML
<link href=
    "https://fonts.googleapis.com/css?family=Material+Icons|Google+Sans|Lato|Material+Symbols+Outlined|Quicksand|Poppins|Saira+Semi+Condensed|MuseoModerno|Fira+Code|JetBrains+Mono" rel="stylesheet"
/>
```

### Intro

This API was released on December 14th, 2026. Like the HTMLCarousel API, it is a `class` supported in Khan Academy by only defining it if it hasn't been defined yet. It's the most complex of the APIs; it provides the basic features required for a fully working editor! The current version supports HTML, CSS, JavaScript, JSON, C++, Markdown, and plaintext, with full highlighting, basic features (i.e., four-tab indentation, same-line indentation, Ctrl+/ commenting) along with highlighting support for Node.js and Processing.js.

This API was intended to be used alongside jscanvas.js for the purpose of drawing live on a canvas, but I got carried away and created an API that can be used for just about anything! It comes with 21 functions (including `constructor`).

* `constructor()`: Creates the `EditorAPI` object.
* `isInsideRawTextTag(source, position, tagNames=null)`: A `static` function that checks if a source (intended to be HTML source code), starting at the index `position`, is inside an HTML tag that doesn't use HTML. &lt;sass-scipt&gt;, &lt;script&gt;, &lt;sass-style&gt;, &lt;style&gt;, &lt;style-sass&gt; are the only tags accepted as an `Array` through the `tagNames` array. The tags in that array are the ones the function checks to see whether the user is typing one.
* `findMatchingHTMLTags (source, position)`: `static` function; finds the matching opening or closing HTML tag at the caret `position`. It is void in comments and ignores tags like `<img>` or `<br>`. Returns the following:

```JavaScript
{
	opening: { start, end, name, isClosing, pair },
    closing: { start, end, name, isClosing, pair },
}
```

* `findHTMLTagErrors(source)`: `static` function that scans an HTML string and returns a `Set` containing the character positions where malformed or unmatched HTML tags start. The result is a Set<number></number>, where each number is the starting character index of an erroneous tag. For example, `<div></span></div>` marks the position of `<span>` as an error.
* `returnSelectedLines(ta)`: `static` function that returns an `Object` containing *one* `Array`: `lines`. If the user isn't selecting any content from `ta`, `lines` is an empty `Array`. Otherwise, it returns an `Array` containing `Objects` for each selected line. Each `Object` contains the line's index (relative to `ta`'s total number of lines), and the line's text.
* `findLinesAroundRange(startIndex, endIndex, ta)`: `static` function that finds lines around a range starting from `startIndex` and ending at `endIndex`. Returns an Object containing the properties `before`, all lines before `startIndex`, and `after`, all lines after `endIndex`. The indices are relative to the number of lines (`\n`) in `ta`.
* `isInsideSpecialComment(source, index)`: `static` function that checks if a user is typing inside a special/JSDoc comment. It loops through `source` (a string), ending at `index`, to check if the user is typing inside a special/JSDoc comment. Returns `true` if the conditions are met.
* `highlightJavaScriptTemplate(token)`: A private function that returns the highlighted `<span>` for JavaScript Templates. The content inside `${}` is highlighted as normal JavaScript. Because this function is private, it can't be used outside the class.
* `tools`: a `prototype` Function that allows language-specific features such as `Ctrl+/` commenting, JSDoc comment features, and the auto-entering/opening of pairs.
* `escapeHTML(text)`: Replaces characters like &lt; with &lt, so highlighting the overlay with `<span>` tags doesn't treat the tokens as HTML.
* `lines`: Syncs the editor lines. Updated in `renderOverlay`.
* `setup`: Runs everything in one breath!
* `getLanguage`: Returns an `Object` with the editor's specified language and mode. An unspecified language is flagged as "plaintext."
* `renderOverlay`: Syncs the overlay as the editor is updated.
* `highlightCodeDelimiters(highlighted, source, caret, language)`: This function scans code for `()`, `[]`, and `{}` delimiters and adds CSS highlighting to the syntax-highlighted HTML.  It does the following...
  * Hides delimiters inside strings and comments from matching logic.
  * Matches delimiters according to nesting.
  * Adds `.syntax-code-delimiter-matched` to the opening and closing delimiter nearest the caret.
  * Adds `.syntax-code-delimiter-error` to unmatched or incorrectly ordered delimiters.
  * Preserves existing syntax highlighting.
  * Returns the updated HTML string.
* `highlightCSS(text), highlightMarkdown(text), highlightPython(text), highlightJavaScript(text), highlightCPP(text)`: These five functions return the highlighted content according to their languages. HTML and JSON are highlighted in the following `highlight` function.
* `highlight`: Ultimately highlights everything on the overlay, and is run in `renderOverlay`. HTML and CSS highlighting are handled here, while the other languages are called as functions and assigned to `overlay.innerHTML`.
* `setLanguage(language)`: Aborts all previous event listeners, changes the language, and resets it all.


## Disclaimer

This repository, officially called Henry Coderson KA Repositories, is under development. AllentownCoder recently gave me all rights to this account; I now have full access to replicate or republish all existing files. This repository is *unfinished*, and upcoming APIs, including the GIFPlayerAPI, will come soon, likely when the official Version 2 of this repository is released!

## Credits

All code and documentation are respectfully owned by Henry Coderson, 2026-27. Licensed under the Apache License 2.0, which allows the commercialization of these files. **Notice that all files outside this repository are void of this license!**
