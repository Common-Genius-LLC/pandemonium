'use strict';

import { LitElement, html, css } from 'lit';
import { dispatch } from '../../utils/events.js';
import { LOGIN_PATH } from '../../app-root/gate.js';
import painting from '../../assets/landing/painting.webp';
import painting1280 from '../../assets/landing/painting-1280.webp';
import headlineDesktop from '../../assets/landing/headline-desktop.svg';
import headlineTablet1 from '../../assets/landing/headline-tablet-1.svg';
import headlineTablet2 from '../../assets/landing/headline-tablet-2.svg';
import headlineMobile1 from '../../assets/landing/headline-mobile-1.svg';
import headlineMobile2 from '../../assets/landing/headline-mobile-2.svg';
import wordmarkDesktop from '../../assets/landing/wordmark-desktop.svg';
import wordmarkTablet from '../../assets/landing/wordmark-tablet.svg';
import wordmarkMobile from '../../assets/landing/wordmark-mobile.svg';

// What someone sees who is not signed in: one screen, built from the Figma file
// "Pandemonium Landing Page", section "Final Landing Page V2" (node 68:3, the
// corrected one), which draws it at three widths: Mobile (462, node 62:150),
// Tablets (712, node 46:2), Desktop (1512, node 62:84), each 993 tall.
//
// The small frames break the wordmark across two lines by setting it twice,
// offset, with each frame's edge cropping it: PANDE / MONIUM on tablets,
// PANDEM / ONIUM on mobile.
//
// A black band holding the headline, the painting (Kandinsky, Composition VII,
// public domain), and a black band holding the PANDEMONIUM wordmark. The
// headline and the wordmark are the design's own vector art, not typeset, so
// they are exactly the letterforms drawn. The small frames set the headline in
// Knockout, which the app does not carry, so those are Figma's own SVG exports
// of the two text blocks (outlined), at the size Figma exported them.
//
// Every measurement below is the Figma value in that frame's pixels, times
// --u, one design pixel. At the design size the page is pixel for pixel the
// frame. The page never scrolls: it is exactly the window, and the painting
// takes whatever height the two bands leave.
//
// On desktop --u is the smaller of width / 1512 and height / 993, so a window
// wider than the frame's shape (most desktop windows) scales the bands by its
// height instead of letting them grow with the width and squeeze the painting
// to a strip; the painting keeps the design's share of the height. The bands
// still run edge to edge, with the headline held to the left and the buttons
// and wordmark to the right, at their design margins.
//
// The small frames use the same min(), so a short window (a phone with its
// browser bars, a narrow desktop window) cannot push the painting off the
// page. When the window is wider than the frame at that scale, each piece
// holds the edge it sits against in the design, like desktop: the first
// headline block to the left, the indented second block (with the buttons
// under it on mobile) to the right. The wordmark's first line is held right and
// its second left, so each is still cut by the window edge it touches and they
// read PANDE / MONIUM (PANDEM / ONIUM on mobile). Right-held pieces are placed
// as left: calc(100% - distance), the design x measured back from the frame's
// right edge, so at the design width they are exactly where Figma has them.
//
// The Tablets frame draws no buttons. Without them a tablet visitor could not
// sign in at all, so they sit top right in the header, where that layout has
// empty black, at the mobile frame's button size.
//
// Sign Up and Login both go to the sign-in page; Sign Up opens it on "Create
// account" (the mode rides in history state, see pandemonium-app.js).

export class PandemoniumLanding extends LitElement {
  static styles = css`
    /* A page, not the tool: its words are selectable, unlike the app's
       interface (global.css makes everything under <pandemonium-app> not). */
    :host{
      position:fixed;inset:0;z-index:60;overflow:hidden;
      background:var(--landing-bg);color:var(--landing-ink);font-family:var(--sans);
      -webkit-user-select:text;user-select:text;
      container-type:size;
    }
    .page{
      --w:1512;--u:min(calc(100cqw / 1512), calc(100cqh / 993));
      position:relative;overflow:hidden;height:100%;
      display:grid;grid-template-rows:auto minmax(0,1fr) auto;
    }
    .layout{display:none}

    /* The painting is the frame's background, sized exactly as the design
       sizes it, and the two black bands sit over it. */
    .art{position:absolute;left:0;right:0;top:calc(-12 * var(--u));bottom:0;z-index:0}
    .art img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 50%}

    header,footer{position:relative;z-index:1;background:var(--landing-bg);overflow:hidden}
    header{height:calc(365 * var(--u))}
    footer{height:calc(203 * var(--u))}
    .middle{position:relative;z-index:1}
    header img,footer img{position:absolute;display:block;max-width:none}
    .f{position:absolute;inset:0}
    h1{margin:0}

    .cta{position:absolute;display:flex;align-items:center}
    .cta button{
      display:flex;align-items:center;justify-content:center;flex:none;
      border:0;margin:0;padding:0;cursor:pointer;overflow:hidden;
      font:500 calc(26 * var(--u))/calc(32 * var(--u)) var(--sans);
      white-space:nowrap;
    }
    .cta span{text-box:trim-both cap alphabetic}
    .cta .signup{background:var(--landing-pink);color:var(--landing-ink)}
    .cta .login{background:var(--landing-ink);color:var(--landing-bg)}
    .cta button:hover{filter:brightness(1.12)}
    .cta .login:hover{filter:brightness(.9)}
    .cta button:focus-visible{outline:2px solid var(--landing-ink);outline-offset:3px}
    .cta .login:focus-visible{outline-color:var(--landing-pink)}

    /* ---------- Desktop, Figma 62:84 (1512 x 993) ---------- */
    .desktop{display:contents}
    .desktop .headline{left:calc(18.441 * var(--u));top:calc(27.912 * var(--u));width:calc(1218.222 * var(--u));height:calc(103.645 * var(--u))}
    .desktop .cta{right:calc(44 * var(--u));top:calc(272.5 * var(--u));gap:calc(16 * var(--u))}
    .desktop .cta button{height:calc(47 * var(--u));border-radius:calc(37 * var(--u))}
    .desktop .cta .signup{width:calc(144 * var(--u))}
    .desktop .cta .login{width:calc(142 * var(--u))}
    .desktop .wordmark{right:calc(27.015 * var(--u));top:calc(101.5 * var(--u));width:calc(1076.982 * var(--u));height:calc(83.455 * var(--u))}

    /* ---------- Tablets, Figma 46:2 (712 x 993) ---------- */
    .tablet header{height:calc(391 * var(--u))}
    .tablet .hl1{left:calc(18.491 * var(--u));top:calc(17.5 * var(--u));width:calc(403 * var(--u));height:calc(176 * var(--u))}
    .tablet .hl2{left:calc(100% - 548 * var(--u));top:calc(193.5 * var(--u));width:calc(537 * var(--u));height:calc(167 * var(--u))}
    .tablet .cta{right:calc(22 * var(--u));top:calc(27.5 * var(--u))}
    .tablet .wm1{left:calc(100% - 506.036 * var(--u));top:calc(12.571 * var(--u))}
    .tablet .wm2{left:calc(-511.808 * var(--u));top:calc(107.071 * var(--u))}
    .tablet .wordmark{width:calc(1147.625 * var(--u));height:calc(88.929 * var(--u))}

    /* ---------- Mobile, Figma 62:150 (462 x 993) ---------- */
    .mobile header{height:calc(349 * var(--u))}
    .mobile .hl1{left:calc(18.491 * var(--u));top:calc(17.5 * var(--u));width:calc(252 * var(--u));height:calc(75 * var(--u))}
    .mobile .hl2{left:calc(100% - 352.498 * var(--u));top:calc(114 * var(--u));width:calc(337 * var(--u));height:calc(114 * var(--u))}
    .mobile .cta{left:calc(100% - 353 * var(--u));top:calc(258 * var(--u))}
    .mobile .wm1{left:calc(100% - 399.738 * var(--u));top:calc(38.065 * var(--u))}
    .mobile .wm2{left:calc(-400.249 * var(--u));top:calc(112.343 * var(--u))}
    .mobile .wordmark{width:calc(712.954 * var(--u));height:calc(55.246 * var(--u))}

    /* The mobile button set, also used on tablets. */
    .small .cta{gap:calc(10.346 * var(--u))}
    .small .cta button{
      height:calc(40.521 * var(--u));border-radius:calc(31.899 * var(--u));
      font-size:calc(22.416 * var(--u));line-height:calc(27.589 * var(--u));
    }
    .small .cta .login{width:calc(122.424 * var(--u))}
    .small .cta .signup{width:calc(124.149 * var(--u));height:calc(40.14 * var(--u))}

    /* Which frame: the host is the viewport, so plain media queries. The
       tablet frame is drawn portrait; a landscape window under 1100 (a tablet
       on its side, a small laptop) takes the desktop frame, which is the
       shape it suits, rather than scaling a portrait poster off the bottom. */
    @media (max-width:1099.98px) and (max-aspect-ratio:1/1){
      .page{--w:712;--u:min(calc(100cqw / 712), calc(100cqh / 993))}
      .desktop{display:none}
      .tablet{display:contents}
      /* The tablet frame shows the left of the painting at its desktop size
         (Figma crops it to a 718.8 box, measured to the same picture): cover
         scales it by height in this tall box, and it is held to the left. */
      .art{top:calc(-11.5 * var(--u))}
      .art img{object-position:0 50%}
    }
    @media (max-width:599.98px){
      .page{--w:462;--u:min(calc(100cqw / 462), calc(100cqh / 993))}
      .desktop,.tablet{display:none}
      .mobile{display:contents}
      /* The mobile frame crops the painting by hand: drawn 1175.6 x 781.2 at
         (-234, 180). Measured by matching Figma's render of the fill against
         the source, since its code export reports only "bottom". Here the box
         runs the full width, 180 down to 31.8 above the foot, so cover scales
         the painting by height to that same 1175.6 wide, and 32.79% places it
         at -234: (462 - 1175.6) x 0.3279. */
      .art{top:calc(180 * var(--u));bottom:calc(31.8 * var(--u))}
      .art img{object-position:32.79% 50%}
    }
  `;

  #go(mode) {
    dispatch(this, 'pandemonium-navigate', { path: LOGIN_PATH, state: { mode } });
  }

  #cta(order, size) {
    const signup = html`<button class="signup" @click=${() => this.#go('register')}><span>Sign Up</span></button>`;
    const login = html`<button class="login" @click=${() => this.#go('signin')}><span>Login</span></button>`;
    return html`<nav class="cta ${size}" aria-label="Account">${order === 'login-first' ? [login, signup] : [signup, login]}</nav>`;
  }

  render() {
    // The wordmark is set twice in the small layouts, broken across two lines;
    // the second copy is decoration, as is the second half of the headline,
    // whose words the first image's alt already says.
    const HL = "Production is hell, and it's open for public beta";
    const wm = (cls, src, alt = '') => html`<img class="wordmark ${cls}" src=${src} alt=${alt}>`;
    const hl = (a, b) => html`<h1><img class="hl1" src=${a} alt=${HL}><img class="hl2" src=${b} alt=""></h1>`;
    return html`
      <div class="page">
        <div class="art" aria-hidden="true">
          <img src=${painting} srcset="${painting1280} 1280w, ${painting} 2560w" sizes="(max-width: 1099px) 1600px, 100vw" alt="">
        </div>

        <div class="layout desktop">
          <header>
            <h1><img class="headline" src=${headlineDesktop} alt=${HL}></h1>
            ${this.#cta('signup-first')}
          </header>
          <div class="middle"></div>
          <footer><img class="wordmark" src=${wordmarkDesktop} alt="Pandemonium"></footer>
        </div>

        <div class="layout tablet small">
          <header><div class="f">
            ${hl(headlineTablet1, headlineTablet2)}
            ${this.#cta('login-first')}
          </div></header>
          <div class="middle"></div>
          <footer><div class="f">${wm('wm1', wordmarkTablet, 'Pandemonium')}${wm('wm2', wordmarkTablet)}</div></footer>
        </div>

        <div class="layout mobile small">
          <header><div class="f">
            ${hl(headlineMobile1, headlineMobile2)}
            ${this.#cta('login-first')}
          </div></header>
          <div class="middle"></div>
          <footer><div class="f">${wm('wm1', wordmarkMobile, 'Pandemonium')}${wm('wm2', wordmarkMobile)}</div></footer>
        </div>
      </div>
    `;
  }
}

customElements.define('pandemonium-landing', PandemoniumLanding);
