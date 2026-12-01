"""Original cut-paper illustrations for Sports and Career seed sessions.

Only central artwork is returned. The poster generator owns the surrounding
600 x 800 frame, background, event heading and event information.
"""

from __future__ import annotations

from html import escape
from math import sqrt

INK = '#162720'
PAPER = '#FFFCF5'
TEAL = '#005B55'
CORAL = '#EB8C76'
BLUE = '#187C9D'
YELLOW = '#F0C755'


def _path(d, fill=INK, stroke='none', width=0, extra=''):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" {extra}/>'


def _line(x1, y1, x2, y2, colour=INK, width=4, extra=''):
    return _path(f'M{x1} {y1}L{x2} {y2}', 'none', colour, width, extra)


def _rect(x, y, width, height, colour, radius=0, extra=''):
    return f'<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="{radius}" fill="{colour}" {extra}/>'


def _circle(x, y, radius, colour, extra=''):
    return f'<circle cx="{x}" cy="{y}" r="{radius}" fill="{colour}" {extra}/>'


def _ellipse(x, y, rx, ry, colour, extra=''):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{colour}" {extra}/>'


def _text(x, y, value, size=20, colour=INK, extra=''):
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="700" fill="{colour}" {extra}>{escape(value)}</text>'


def _group(parts, transform=''):
    return f'<g transform="{transform}">' + ''.join(parts) + '</g>'


def _bib(x, y, colour, scale=1):
    return _group([
        _path('M-32 0H-13Q0 30 13 0H32L54 30L32 49V130H-32V49L-54 30Z', colour),
        _path('M-13 0Q0 30 13 0', 'none', PAPER, 4),
        _rect(-20, 67, 40, 9, PAPER),
    ], f'translate({x} {y}) scale({scale})')


def _captain_free():
    return ''.join([
        _path('M145 395Q300 272 459 399', 'none', TEAL, 4, 'stroke-dasharray="9 9"'),
        _path('M451 376L464 401L436 397', 'none', TEAL, 4),
        _path('M445 468Q425 598 344 616M252 624Q136 598 123 476', 'none', BLUE, 4, 'stroke-dasharray="9 9"'),
        _path('M109 497L123 473L140 496', 'none', BLUE, 4),
        _bib(148, 358, CORAL), _bib(444, 358, BLUE), _bib(297, 493, TEAL, 1.07),
        _circle(298, 389, 42, YELLOW),
        _path('M261 371Q299 392 335 371M262 409Q299 385 334 409M298 348V430', 'none', INK, 3),
        _circle(208, 572, 8, YELLOW), _circle(387, 573, 8, CORAL),
    ])


def _balance_break():
    return ''.join([
        _line(101, 650, 512, 650, INK, 3),
        _ellipse(249, 638, 52, 9, YELLOW),
        _rect(372, 412, 97, 92, CORAL, 6),
        _line(383, 497, 375, 638, INK, 8), _line(459, 497, 475, 638, INK, 8),
        _rect(354, 503, 132, 17, INK),
        _circle(260, 328, 34, CORAL),
        _path('M226 374L285 368L308 483L233 489Z', TEAL),
        _path('M280 391L334 428L391 416', 'none', TEAL, 24, 'stroke-linecap="round" stroke-linejoin="round"'),
        _path('M235 396L182 438L133 408', 'none', TEAL, 22, 'stroke-linecap="round" stroke-linejoin="round"'),
        _path('M250 481L252 614L222 633H273L277 482Z', INK),
        _path('M283 480L325 533L291 575L263 571L294 531L264 493Z', INK),
        _line(151, 552, 181, 552, BLUE, 4),
        _line(165, 538, 165, 566, BLUE, 4),
    ])


def _canal_coasting():
    parts = [
        _path('M67 620Q184 587 300 624T533 626', 'none', BLUE, 16),
        _path('M72 653Q187 624 301 653T531 655', 'none', BLUE, 5),
        _circle(173, 516, 78, 'none', f'stroke="{INK}" stroke-width="9"'),
        _circle(429, 516, 78, 'none', f'stroke="{INK}" stroke-width="9"'),
    ]
    for x in [173, 429]:
        for dx, dy in [(0, 72), (62, 36), (62, -36)]:
            parts.append(_line(x - dx, 516 - dy, x + dx, 516 + dy, TEAL, 2))
        parts.append(_circle(x, 516, 9, INK))
    parts += [
        _path('M173 516L231 409L291 516ZM231 409H386L291 516M429 516L380 391L373 364', 'none', CORAL, 12, 'stroke-linejoin="round"'),
        _line(231, 409, 222, 383, INK, 9), _rect(195, 374, 62, 13, INK, 6),
        _path('M373 364H421Q441 365 436 386', 'none', INK, 9, 'stroke-linecap="round"'),
        _circle(291, 516, 17, TEAL), _line(291, 516, 318, 537, INK, 5), _line(310, 540, 332, 540, INK, 6),
        _circle(138, 339, 30, YELLOW),
        _path('M81 582L91 551L99 582M497 595L508 565L517 595', TEAL),
    ]
    return ''.join(parts)


def _paddle(x, y, colour, angle):
    return _group([
        _rect(-13, 30, 26, 95, INK, 7),
        _ellipse(0, -8, 59, 69, colour, f'stroke="{INK}" stroke-width="4"'),
        _path('M-45 32Q0 59 45 32', 'none', PAPER, 3),
        _line(-7, 86, 7, 86, PAPER, 3),
    ], f'translate({x} {y}) rotate({angle})')


def _table_tennis_returns():
    return ''.join([
        _path('M84 502L450 465L523 586L152 641Z', BLUE),
        _path('M97 508L445 477L505 580L159 628ZM280 491L330 608', 'none', PAPER, 4),
        _path('M121 552L486 512V464L121 504Z', TEAL),
        *[_line(x, 505 - (x - 121) * .108, x, 550 - (x - 121) * .108, PAPER, 2) for x in range(133, 480, 24)],
        _line(121, 527, 486, 487, PAPER, 2),
        _line(112, 504, 492, 462, INK, 6),
        _paddle(178, 388, CORAL, -26), _paddle(417, 379, TEAL, 31),
        _path('M245 362Q289 315 329 354Q351 379 316 424', 'none', INK, 3, 'stroke-dasharray="7 8"'),
        _circle(307, 435, 16, PAPER, f'stroke="{INK}" stroke-width="3"'),
    ])


def _slow_ultimate():
    return ''.join([
        _path('M100 615L134 555L167 615ZM429 615L463 555L497 615Z', CORAL),
        _rect(90, 615, 87, 13, INK), _rect(419, 615, 87, 13, INK),
        _path('M114 469Q270 328 476 421', 'none', TEAL, 5, 'stroke-dasharray="11 10"'),
        _path('M456 398L481 422L447 429', 'none', TEAL, 5),
        _ellipse(294, 417, 119, 38, YELLOW, 'transform="rotate(-16 294 417)"'),
        _ellipse(294, 413, 91, 23, 'none', f'stroke="{INK}" stroke-width="4" transform="rotate(-16 294 413)"'),
        _path('M186 539Q181 509 204 495Q225 483 233 507L235 552Q222 569 200 559Z', TEAL),
        _ellipse(216, 578, 17, 13, TEAL),
        _path('M305 566Q300 536 323 522Q344 510 352 534L354 579Q341 596 319 586Z', BLUE),
        _ellipse(335, 605, 17, 13, BLUE),
        _line(94, 654, 512, 654, INK, 3),
        _line(118, 376, 154, 366, CORAL, 5), _line(119, 354, 144, 337, CORAL, 5),
    ])


def _weekend_footwork():
    return ''.join([
        _path('M100 381H240L222 366M240 381L222 396M328 456H478L460 441M478 456L460 471', 'none', TEAL, 5),
        _path('M158 305L339 566', 'none', INK, 17, 'stroke-linecap="round"'),
        _path('M315 543L345 551L382 583L466 558L483 593Q453 622 383 627L347 603Z', CORAL),
        _path('M356 574L386 605L461 581M371 587L376 616M398 602L402 614M423 595L429 607M447 587L455 599', 'none', INK, 3),
        _line(172, 326, 185, 317, PAPER, 4), _line(180, 339, 193, 330, PAPER, 4),
        _path('M113 523L147 472L181 523Z', YELLOW), _rect(103, 523, 89, 13, INK),
        _circle(263, 615, 39, PAPER, f'stroke="{INK}" stroke-width="4"'),
        *[_circle(x, y, 6, INK) for x, y in [(248, 594), (272, 592), (239, 618), (264, 614), (281, 632), (254, 638)]],
        _path('M344 328L348 351L370 360L348 369L344 391L336 369L315 360L337 351Z', BLUE),
    ])


def _court_shuffle():
    return ''.join([
        _rect(86, 320, 428, 305, TEAL),
        _rect(105, 339, 390, 267, 'none', extra=f'stroke="{PAPER}" stroke-width="4"'),
        _line(300, 339, 300, 606, PAPER, 5),
        _line(105, 472, 495, 472, PAPER, 3),
        _line(167, 339, 167, 606, PAPER, 2), _line(433, 339, 433, 606, PAPER, 2),
        *[_line(293, y, 307, y, PAPER, 2) for y in range(350, 605, 14)],
        _circle(213, 405, 30, CORAL), _circle(386, 534, 30, CORAL),
        _circle(224, 550, 30, YELLOW), _circle(376, 390, 30, YELLOW),
        _path('M199 453Q239 474 227 495M214 482L227 497L245 484', 'none', CORAL, 5),
        _path('M389 481Q351 465 372 440M354 447L373 437L381 456', 'none', YELLOW, 5),
        _circle(213, 405, 10, INK), _circle(376, 390, 10, INK),
        _circle(224, 550, 10, INK), _circle(386, 534, 10, INK),
        _text(85, 664, 'MAKE ROOM FOR YOUR PARTNER', 18),
    ])


def _sole(x, y, colour, angle=0):
    return _group([
        _path('M-26 31L-29-29Q-28-62-4-64Q24-67 30-36L25 31Z', colour),
        _rect(-23, 40, 46, 28, colour, 8),
        _path('M-19-21H20M-19-5H20M-18 12H18', 'none', PAPER, 3),
    ], f'translate({x} {y}) rotate({angle})')


def _quiet_footwork():
    return ''.join([
        _path('M222 310L130 653M356 310L472 653', 'none', YELLOW, 13),
        *[_line(222 - i * 15.4, 310 + i * 57, 356 + i * 19.3, 310 + i * 57, YELLOW, 10) for i in range(7)],
        _sole(263, 474, CORAL, -15), _sole(353, 559, TEAL, 12),
        _path('M425 363L464 338L490 379M441 403L480 378L506 419', 'none', BLUE, 5),
        _circle(157, 331, 9, CORAL), _circle(136, 361, 5, CORAL),
        _line(73, 655, 525, 655, INK, 3),
    ])


def _long_sit():
    return ''.join([
        _path('M100 647L462 647L522 670H72Z', YELLOW),
        _rect(214, 443, 103, 100, CORAL, 7),
        _line(225, 539, 215, 637, INK, 8), _line(303, 539, 318, 637, INK, 8),
        _rect(207, 539, 134, 17, INK),
        _circle(294, 350, 32, CORAL),
        _path('M259 390L320 386L344 505L266 522Z', TEAL),
        _path('M270 410L213 374L184 313M312 404L365 365L383 308', 'none', TEAL, 23, 'stroke-linecap="round" stroke-linejoin="round"'),
        _path('M273 507L374 508L397 610L430 624H375L348 546L278 547Z', INK),
        _path('M298 538L319 604L309 628H347L344 598L328 535Z', INK),
        _path('M161 401Q115 451 146 513M129 492L148 517L161 488', 'none', BLUE, 5),
        _path('M425 360Q466 403 443 464M432 440L441 468L461 447', 'none', BLUE, 5),
    ])


def _racket(x, y, angle, colour):
    parts = [_line(0, 24, 0, 124, colour, 14), _rect(-10, 98, 20, 49, INK, 4)]
    for delta in [-40, -20, 0, 20, 40]:
        half_height = round(76 * sqrt(1 - (delta / 56) ** 2), 2)
        parts.append(_line(delta, -56 - half_height, delta, -56 + half_height, colour, 2))
    for delta in [-60, -40, -20, 0, 20, 40, 60]:
        half_width = round(56 * sqrt(1 - (delta / 76) ** 2), 2)
        parts.append(_line(-half_width, -56 + delta, half_width, -56 + delta, colour, 2))
    parts.append(_ellipse(0, -56, 56, 76, 'none', f'stroke="{colour}" stroke-width="10"'))
    return _group(parts, f'translate({x} {y}) rotate({angle})')


def _rally_repeat():
    return ''.join([
        _path('M198 328Q301 277 405 329M386 307L409 330L377 333', 'none', BLUE, 5),
        _path('M398 628Q296 674 201 629M228 626L197 627L217 650', 'none', CORAL, 5),
        _racket(207, 482, -31, TEAL), _racket(406, 486, 31, BLUE),
        _path('M278 440L250 347L279 364L299 335L316 366L344 348L323 442Z', PAPER, INK, 3),
        _path('M279 364L289 439M299 335L300 439M316 366L312 439M256 370H338M265 400H332', 'none', INK, 2),
        _path('M277 436H324V450Q301 483 278 452Z', CORAL, INK, 3),
    ])


def _plain_language():
    return ''.join([
        _rect(91, 316, 349, 206, CORAL, extra='transform="rotate(-7 265 419)"'),
        _rect(145, 423, 344, 211, PAPER, extra=f'stroke="{INK}" stroke-width="3" transform="rotate(3 317 528)"'),
        _text(126, 379, 'HELPED WITH', 23), _text(130, 413, 'VARIOUS THINGS', 23),
        _line(117, 383, 384, 367, INK, 4), _line(123, 417, 395, 404, INK, 4),
        _rect(170, 461, 116, 42, YELLOW), _text(182, 491, 'I MADE', 25),
        _line(174, 537, 449, 537, TEAL, 6), _line(174, 567, 418, 567, TEAL, 5),
        _line(174, 595, 362, 595, TEAL, 5),
        _path('M489 322L513 344L420 455L391 468L400 438Z', BLUE, INK, 3),
        _path('M391 468L400 438L420 455Z', YELLOW),
    ])


def _community_in_90():
    return ''.join([
        _rect(339, 297, 70, 21, INK, 4), _line(374, 318, 374, 338, INK, 9),
        _circle(374, 420, 91, YELLOW, f'stroke="{INK}" stroke-width="5"'),
        _path('M374 346V420L417 447', 'none', INK, 6),
        _text(318, 475, '90 SEC', 25),
        _path('M89 344H291V485H165L128 520V485H89Z', TEAL),
        _text(117, 394, 'A PROBLEM.', 22, PAPER), _text(117, 428, 'A CHOICE.', 22, PAPER), _text(117, 462, 'A CHANGE.', 22, PAPER),
        _rect(104, 550, 108, 81, CORAL), _rect(247, 550, 108, 81, BLUE), _rect(391, 550, 108, 81, TEAL),
        _text(144, 605, '1', 43), _text(287, 605, '2', 43, PAPER), _text(431, 605, '3', 43, PAPER),
        _path('M220 590H237L231 584M237 590L231 596M362 590H381L375 584M381 590L375 596', 'none', INK, 3),
    ])


def _job_ad_translation():
    return ''.join([
        _rect(106, 298, 268, 327, PAPER, extra=f'stroke="{INK}" stroke-width="3" transform="rotate(-4 240 461)"'),
        _rect(132, 326, 182, 42, TEAL), _text(148, 355, 'THE ROLE', 24, PAPER),
        *[_line(133, y, end, y, INK, 5) for y, end in [(397, 333), (425, 297), (477, 339), (505, 319), (555, 307), (583, 330)]],
        _line(130, 438, 308, 438, CORAL, 9), _line(130, 518, 333, 518, YELLOW, 9),
        _circle(363, 444, 83, YELLOW, f'stroke="{INK}" stroke-width="5"'),
        _circle(363, 444, 67, PAPER, f'stroke="{INK}" stroke-width="3"'),
        _text(339, 476, '?', 87, TEAL),
        _line(420, 506, 491, 583, INK, 21, 'stroke-linecap="round"'),
        _line(452, 541, 468, 557, CORAL, 23),
        _rect(387, 617, 102, 22, CORAL),
    ])


def _first_week_questions():
    return ''.join([
        _rect(114, 309, 296, 343, TEAL, 5),
        _rect(135, 334, 254, 296, PAPER),
        _rect(210, 296, 104, 43, INK, 5),
        _text(155, 382, 'WEEK ONE', 27),
        _line(153, 401, 369, 401, INK, 3),
        *[_rect(157, y, 24, 24, 'none', extra=f'stroke="{TEAL}" stroke-width="3"') for y in [427, 493, 559]],
        _text(201, 447, 'WHO?', 24), _text(201, 513, 'WHERE?', 24), _text(201, 579, 'HOW?', 24),
        _line(201, 463, 351, 463, CORAL, 4), _line(201, 529, 351, 529, BLUE, 4), _line(201, 595, 351, 595, YELLOW, 5),
        _path('M374 433H513V534H460L427 563V534H374Z', CORAL),
        _circle(416, 478, 8, INK), _circle(444, 478, 8, INK), _circle(472, 478, 8, INK),
        _path('M452 309L477 326L449 368L423 351Z', YELLOW),
    ])


def _alumni_email():
    return ''.join([
        _path('M91 440L299 293L507 440V629H91Z', TEAL, INK, 3),
        _rect(147, 335, 306, 253, PAPER, extra=f'stroke="{INK}" stroke-width="3"'),
        _text(169, 376, 'A SMALL ASK', 24),
        _line(170, 397, 428, 397, INK, 3),
        _line(170, 427, 414, 427, TEAL, 5), _line(170, 453, 391, 453, TEAL, 5),
        _rect(167, 480, 263, 28, YELLOW), _line(180, 495, 403, 495, INK, 4),
        _path('M91 440L299 556L507 440V629H91Z', CORAL, INK, 3),
        _path('M92 628L259 534M507 628L340 534', 'none', INK, 3),
        _circle(436, 563, 42, YELLOW),
        _path('M413 563L430 580L460 546', 'none', INK, 6),
        _path('M479 330L521 315L505 358L497 340Z', BLUE),
    ])


def _internship_questions():
    return ''.join([
        _rect(105, 318, 290, 316, PAPER, extra=f'stroke="{INK}" stroke-width="3" transform="rotate(-5 250 476)"'),
        _text(136, 366, 'BEFORE YOU SAY YES', 19),
        _line(132, 386, 355, 386, INK, 3),
        _circle(159, 429, 20, TEAL),
        _path('M147 432Q159 413 171 432M159 420V444', 'none', PAPER, 3),
        _text(194, 438, 'SUPPORT', 21),
        _rect(141, 481, 36, 29, BLUE), _line(159, 481, 159, 510, PAPER, 2),
        _text(194, 504, 'LEARNING', 21),
        _circle(159, 568, 20, CORAL), _path('M159 552V568L171 574', 'none', INK, 3),
        _text(194, 577, 'HOURS', 21),
        _path('M362 402H507V539H449L413 573V539H362Z', YELLOW),
        _text(402, 503, '?', 91),
        _path('M420 608L457 635L505 579', 'none', TEAL, 8),
    ])


def _portfolio_caption():
    return ''.join([
        _rect(104, 307, 377, 321, CORAL, extra='transform="rotate(-4 292 467)"'),
        _rect(127, 325, 365, 322, PAPER, extra=f'stroke="{INK}" stroke-width="3"'),
        _rect(147, 345, 324, 170, TEAL),
        _circle(388, 393, 30, YELLOW),
        _path('M170 493L227 383L281 493Z', CORAL),
        _rect(296, 424, 112, 70, BLUE),
        _path('M281 493L336 391L390 493Z', PAPER),
        _text(148, 555, 'MADE / HOW / FOR WHOM', 18),
        _line(148, 580, 460, 580, TEAL, 4), _line(148, 603, 414, 603, TEAL, 4),
        _path('M76 542H99V619H76M509 542H529V619H509', 'none', INK, 5),
        _line(283, 635, 283, 665, CORAL, 5), _line(263, 664, 303, 664, CORAL, 5),
    ])


def _mock_feedback():
    return ''.join([
        _path('M118 310H341V416H273L236 449V416H118Z', TEAL),
        _line(145, 344, 306, 344, PAPER, 5), _line(145, 374, 270, 374, PAPER, 5),
        _path('M316 421H509V534H452L478 565L415 534H316Z', CORAL),
        _path('M342 480L358 496L386 465', 'none', INK, 5),
        _line(404, 465, 483, 465, INK, 4), _line(404, 491, 467, 491, INK, 4),
        _circle(177, 482, 29, YELLOW), _circle(414, 581, 23, BLUE),
        _path('M133 582V548Q177 502 221 548V582Z', TEAL),
        _path('M375 657V632Q414 598 453 632V657Z', BLUE),
        _rect(93, 592, 222, 12, INK), _line(118, 604, 112, 660, INK, 6), _line(289, 604, 295, 660, INK, 6),
        _rect(216, 548, 90, 33, PAPER, extra=f'stroke="{INK}" stroke-width="2" transform="rotate(-8 261 564)"'),
        _line(231, 562, 286, 555, CORAL, 3),
    ])


def _offer_grid():
    parts = [
        _rect(78, 307, 442, 346, PAPER, extra=f'stroke="{INK}" stroke-width="3"'),
        _rect(78, 307, 442, 62, TEAL),
        _text(99, 347, 'WHAT MATTERS', 20, PAPER), _text(355, 349, 'A', 29, PAPER), _text(451, 349, 'B', 29, PAPER),
        _line(325, 307, 325, 653, INK, 3), _line(423, 307, 423, 653, INK, 3),
    ]
    for y in [369, 440, 511, 582]:
        parts.append(_line(78, y, 520, y, INK, 3))
    for value, y in [('TRAVEL', 414), ('SUPPORT', 485), ('GROWTH', 556), ('SCHEDULE', 627)]:
        parts.append(_text(103, y, value, 23))
    for x, y, colour in [(374, 405, YELLOW), (470, 405, CORAL), (374, 475, CORAL), (470, 475, BLUE), (374, 546, BLUE), (470, 546, YELLOW), (374, 617, YELLOW), (470, 617, CORAL)]:
        parts.append(_circle(x, y, 18, colour))
    parts += [_path('M360 548L371 557L389 536M456 477L467 486L484 465', 'none', PAPER, 4)]
    return ''.join(parts)


_ARTWORK = {
    'demo-v2-e-rally-repeat': _rally_repeat,
    'demo-v3-campus-e-captain-free': _captain_free,
    'demo-v3-campus-e-balance-break': _balance_break,
    'demo-v3-campus-e-canal-coasting': _canal_coasting,
    'demo-v3-campus-e-table-tennis-returns': _table_tennis_returns,
    'demo-v3-campus-e-slow-ultimate': _slow_ultimate,
    'demo-v3-campus-e-weekend-footwork': _weekend_footwork,
    'demo-v3-campus-e-court-shuffle': _court_shuffle,
    'demo-v3-campus-e-quiet-footwork': _quiet_footwork,
    'demo-v3-campus-e-long-sit': _long_sit,
    'demo-v3-campus-e-plain-language': _plain_language,
    'demo-v3-campus-e-community-in-90': _community_in_90,
    'demo-v3-campus-e-job-ad-translation': _job_ad_translation,
    'demo-v3-campus-e-first-week-questions': _first_week_questions,
    'demo-v3-campus-e-alumni-email': _alumni_email,
    'demo-v3-campus-e-internship-questions': _internship_questions,
    'demo-v3-campus-e-portfolio-caption': _portfolio_caption,
    'demo-v3-campus-e-mock-feedback': _mock_feedback,
    'demo-v3-campus-e-offer-grid': _offer_grid,
}

SUPPORTED_IDS = tuple(_ARTWORK)


def artwork(slug: str) -> str | None:
    """Return a session's original SVG fragment, or None for another event."""
    draw = _ARTWORK.get(slug)
    return draw() if draw else None
