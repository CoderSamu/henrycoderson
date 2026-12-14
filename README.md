<img width="400" height="400" alt="image" src="https://github.com/user-attachments/assets/905f3927-7f25-4872-b0ba-daf840ec1c44" />

# Henry Coderson KA Repositories

## THANK YOU

Thank you for using Version 1.41.1 of the Henry Coderson KA Repositories, available on GitHub for free. I appreciate the people—coders, designers, or just plain people with interest in web design—and the commitments they make to this code, as well as the feedback they provide. You can always get notified for more awesome projects by subscribing to me, Henry Coderson, at Khan Academy—when the subpage is finished, that is!

## DISCLAIMERS

* This webpage is distributed under the Apache License 2.0. This license permits the reproduction, modification, distribution, and commercialization of this code. However, this applies to code in *this* repository only. AllentownCoder (Previously CoderSamu) once owned this account, has given it to me for free, and I have modified various features on the account and added many repositories. I merged from the GNU General Public License v3.0 to the Apache License 2.0 to escape the tight share-alike license rule.
* The CodePuter Company, a solo project by AllentownCoder, has given me access to their license, the CodePuter License. It is much more strict and prohibits rights that the Apache License doesn't. For the sake of the Khan Academy community, I will keep these specific files I release on *this* GitHub account under an open-source license because if I didn't, Khan Academy users would lack the right to use that code themselves, which I wouldn't want. This repository was specifically made *for* coders on Khan Academy. My other repositories (Apps, games, etc.) will be published under the CodePuter License.

## INTRODUCTION

Welcome to the Henry Coderosn Khan Academy Repositories! This specific repository is for the Khan Academy Community, providing a dozen or more APIs to help coders code without actually having to code :). The Page, HTMLCarousel, and Editor APIs are all now available on this version of the repository at no cost to you. 

What I'm planning on next is jscanvas.js, a JavaScript branch that I hope will provide more features than the current Processing.js. It'll actually provide both 2D and 3D features in one breath, along with new functions Khan Academy—and the world—has never seen. That, along with the GIFPlayerAPI (*an API intended to allow playing combined GIFs in KA in a video-like format*) will be released in the first package: Version two! 

#### I LOVE STATES

As you may know, I've been working on several states. When I finished this third version of the README, I had finished 11 states. This includes:

* New Mexico
* Arizona
* Nevada
* Utah
* Colorado
* Wyoming
* California
* Oregon
* Idaho
* Washington
* Oklahoma

Texas is next. Until I release the official project, you can check out my state progress [here](https://www.khanacademy.org/computer-programming/united-states-interactive-pjs-map-wipdontvoteyet/6591151908700160)!

## APIs

Below is the list of APIs included in this repository. When the full thing is released, I'll organize them by file and not API.

### PageAPI

The PageAPI allows you to manage multiple pages within a single URL. Although the CSS styling and HTML structure are yours to decide, the API sets up the foundation. The _host_, preferably a main tag, holds all the page div elements, which must have the class .html-page. PageAPI's four functions are in a class as of version 1.0.0: create, activate, remove, and modify. Each of these functions allows you to handle your pages with ease.

The create function allows you to create a new page element, using either raw text or plain HTML. It takes two parameters: *content*, which is the content of the new page, and *type*, which determines whether you'll use innerHTML ("html") or textContent ("text"). It will add a page at the end of the page list in a consecutive manner, and the feature to decide where to place the page (in terms of index) is currently unavailable in this version.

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

This function removes a set, and it requires two arguments (`set`, `carousel`). The `set` argument must be an index number or a `Element`; the function does not allow the HTML ID option. This function works by removing the set from the `carousel`'s track, but this carousel can only be an Element.

#### `slide`, `loop`, and `timeout`

These three functions control the actual movement of the carousel! The slide function takes two parameters: `carousel` (optional, but required if you don't want the constructor `carousel`) and `dir` (left or right; default is right). This function slides the carousel to a page prior to or after the current page, using smooth transform and transition CSS properties for a professional display.

The loop function handles the actual automatic slideshow movement. This uses `requestAnimationFrame`, because I have KA coders in mind! `setTimeout` leaks everywhere, but in KA, even more so! This avoids all that, plus it uses `performance.now()`, another hack technique. It requires only a `carousel` argument, which, like most of the others, defaults to the constructor carousel if not specified. Its buddy, the `timeout` function, takes a delay parameter, which is 10000 milliseconds by default. However, it still has a bug that we are still trying to fix (GitHub Copilot didn't solve it).

#### `configure`

This is an object that contains two functions that set up required or optional UI features. The required one is `configure.buttons`, which controls the buttons and the click handlers. The optional features are in `UserInteraction`, which contains both the touchscreen support for mobile phones and the pause-on-hover feature that prevents the carousel from getting dizzy.

## EditorAPI 

The EditorAPI allows you to create editors.

## Disclaimer

This repository is still in progress. APIs like the GIFPlayer API and the 3DEngineCanvas API are coming soon. Visit this repo regularly to receive updates. Until then, enjoy the two repositories that are here, for free!

## Credits

All code and documentation are respectfully owned by Henry Coderson, 2026. However, CoderSamu is the publisher of this repository and has access to distribute, modify, and commercialize these files at any time.
Copyright (c) 2026 Henry Coderson under the GNU General Public License V3.
