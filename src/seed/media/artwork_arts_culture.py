"""Original cut-paper artwork for the Arts and Culture poster collection.

These are central illustrations only. The poster generator owns the event
heading, date, paper background and accessible description.
"""

from __future__ import annotations

from html import escape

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


def _rect(x, y, w, h, colour, rx=0, extra=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{colour}" {extra}/>'


def _circle(x, y, r, colour, extra=''):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{colour}" {extra}/>'


def _ellipse(x, y, rx, ry, colour, extra=''):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{colour}" {extra}/>'


def _text(x, y, words, size, colour=INK, extra=''):
    return f'<text x="{x}" y="{y}" font-family="Arial, Helvetica, sans-serif" font-size="{size}" font-weight="700" fill="{colour}" {extra}>{escape(words)}</text>'


def _two_colour_saturday():
    # An overprinted semicircle and triangle, still on the registration board.
    s = [
        _rect(105, 325, 338, 290, TEAL, extra='transform="rotate(-6 274 470)"'),
        _rect(141, 297, 326, 296, PAPER, extra='transform="rotate(5 304 445)"'),
        _path('M184 491A112 112 0 0 1 408 491Z', CORAL),
        _path('M281 338L414 548H221Z', BLUE),
        _path('M268 383A112 112 0 0 1 307 380L378 491H237Z', TEAL),
        _line(162, 322, 182, 322, INK, 2), _line(172, 312, 172, 332, INK, 2),
        _line(427, 561, 447, 561, INK, 2), _line(437, 551, 437, 571, INK, 2),
        _rect(72, 562, 96, 39, CORAL, 6),
        _path('M84 601V615H155V601M120 615V658', 'none', INK, 9),
        _rect(106, 646, 28, 24, TEAL, 5),
        _path('M458 401L516 415L472 464Z', CORAL),
        _circle(456, 635, 27, BLUE), _path('M456 608V662A27 27 0 0 0 456 608Z', CORAL),
    ]
    return ''.join(s)


def _riso_night_repeat():
    # Fresh prints on a drying line, with the ink tray and brayer below.
    s = [
        _path('M71 321Q300 357 529 311', 'none', INK, 4),
        _rect(99, 344, 180, 239, PAPER, extra='transform="rotate(-7 189 464)"'),
        _rect(302, 332, 185, 224, PAPER, extra='transform="rotate(6 395 444)"'),
        _path('M133 525V437A55 55 0 0 1 243 437V525Z', CORAL),
        _path('M155 525V437A33 33 0 0 1 221 437V525Z', TEAL),
        _circle(188, 404, 30, BLUE),
        _path('M328 374Q356 343 385 374T443 374V414Q414 383 385 414T328 414Z', BLUE),
        _path('M328 441Q356 410 385 441T443 441V481Q414 450 385 481T328 481Z', CORAL),
        _path('M328 487Q356 456 385 487T443 487V506H328Z', TEAL),
        _rect(143, 327, 16, 45, INK, 3), _rect(420, 321, 16, 42, INK, 3),
        _line(151, 334, 151, 362, PAPER, 2), _line(428, 329, 428, 355, PAPER, 2),
        _rect(206, 609, 223, 49, BLUE, 5), _rect(219, 619, 197, 29, TEAL, 3),
        _rect(260, 580, 94, 31, CORAL, 5),
        _path('M275 580V564H342V580M309 564V540', 'none', INK, 7),
        _line(88, 671, 492, 671, INK, 2),
    ]
    return ''.join(s)


def _words_table_repeat():
    # A table seen from above: the conversation is made of traded word slips.
    s = [_ellipse(300, 484, 226, 155, TEAL)]
    s += [
        _path('M100 337H290V433H226L200 460V433H100Z', PAPER),
        _path('M322 422H504V515H456V544L425 515H322Z', CORAL),
        _path('M165 514H340V598H228L207 620V598H165Z', YELLOW),
        _text(125, 399, 'hello', 43, TEAL),
        _text(345, 481, 'salut', 40),
        _text(194, 570, 'hola', 36),
        _circle(381, 343, 43, CORAL), _circle(381, 343, 30, PAPER),
        _path('M419 332H437V356H419', 'none', CORAL, 9),
        _circle(119, 535, 29, PAPER), _circle(119, 535, 18, BLUE),
        _path('M95 528H80V544H95', 'none', PAPER, 7),
        _path('M402 587Q444 590 465 557', 'none', PAPER, 3),
        _path('M455 558L465 553L468 565', 'none', PAPER, 3),
        _path('M205 300Q264 277 302 308', 'none', INK, 3),
        _path('M291 295L306 310L287 313', 'none', INK, 3),
    ]
    return ''.join(s)


def _photo_walk_repeat():
    # Five different observations form a loose contact sheet.
    s = [
        _rect(75, 326, 138, 155, PAPER), _rect(87, 338, 114, 112, TEAL),
        _path('M87 423H113V397H139V371H165V345H201V450H87Z', CORAL),
        _rect(233, 287, 136, 155, PAPER), _rect(245, 299, 112, 112, BLUE),
        _circle(322, 329, 22, YELLOW), _path('M245 396L285 333L327 411H245Z', PAPER),
        _rect(391, 345, 134, 155, PAPER), _rect(403, 357, 110, 112, CORAL),
        _path('M422 469V410A36 36 0 0 1 494 410V469H474V410A16 16 0 0 0 442 410V469Z', TEAL),
        _rect(140, 502, 139, 162, PAPER), _rect(152, 514, 115, 117, YELLOW),
        _path('M184 631Q185 570 235 531M207 581Q164 583 164 543Q211 545 207 581M215 568Q253 569 252 538Q223 541 215 568', 'none', TEAL, 7),
        _rect(308, 485, 143, 167, PAPER), _rect(320, 497, 119, 122, BLUE),
        _path('M320 527H439M320 565H439M346 497V619M411 497V619', 'none', PAPER, 8),
        _path('M320 594L383 534L439 586V619H320Z', CORAL),
    ]
    for x, y, number in [(89, 470, '01'), (247, 431, '02'), (405, 489, '03'), (154, 653, '04'), (322, 641, '05')]:
        s.append(_text(x, y, number, 12))
    s += [_path('M78 517L97 498M473 625L491 607M197 300L207 283', 'none', INK, 3)]
    return ''.join(s)


def _lantern_shadows():
    # A paper panel and battery lamp cast an enlarged botanical silhouette.
    s = [
        _path('M105 586L357 292H503V620Z', YELLOW),
        _rect(308, 292, 189, 315, PAPER),
        _path('M308 292L269 327V631L308 607Z', CORAL),
        _rect(306, 288, 195, 13, TEAL), _rect(306, 601, 195, 13, TEAL),
        _path('M374 584Q422 471 389 333', 'none', INK, 8),
        _path('M398 475Q321 467 330 391Q399 400 398 475M400 442Q476 442 477 355Q413 358 400 442M387 538Q454 546 468 472Q401 470 387 538', INK),
        _path('M335 642L462 644L510 675L377 660Z', BLUE),
        _path('M353 308V279H449V308', 'none', INK, 5),
        _ellipse(122, 620, 55, 19, TEAL),
        _rect(86, 576, 72, 42, TEAL, 8), _circle(121, 576, 34, CORAL),
        _circle(121, 576, 23, PAPER), _circle(121, 576, 12, YELLOW),
        _line(174, 577, 228, 550, INK, 2), _line(168, 550, 207, 512, INK, 2),
        _path('M170 345L217 322L240 366L194 389Z', TEAL),
        _path('M183 354Q213 329 226 358Q202 377 183 354Z', PAPER),
    ]
    return ''.join(s)


def _detour_maps():
    # Folded directions are anchored by an awning, tree and painted pillar.
    s = [
        _path('M80 345L224 312L369 346L519 316V604L369 635L224 600L80 634Z', PAPER),
        _path('M224 312L369 346V635L224 600Z', YELLOW),
        _path('M80 345L224 312L369 346L519 316V604L369 635L224 600L80 634Z', 'none', INK, 3),
        _line(224, 312, 224, 600, INK, 2), _line(369, 346, 369, 635, INK, 2),
        _path('M123 569L163 526L275 549L292 446L405 472L467 402', 'none', CORAL, 14),
        _circle(123, 569, 13, TEAL), _circle(467, 402, 13, TEAL),
        _rect(111, 413, 83, 67, TEAL), _path('M103 413L119 386H188L201 413Z', CORAL),
        _line(127, 389, 120, 413, PAPER, 7), _line(151, 388, 150, 413, PAPER, 7),
        _line(173, 389, 181, 413, PAPER, 7), _rect(143, 442, 22, 38, PAPER),
        _rect(302, 405, 10, 79, INK), _circle(308, 393, 35, TEAL),
        _circle(285, 419, 27, TEAL), _circle(329, 417, 25, TEAL),
        _rect(429, 521, 28, 63, BLUE), _rect(429, 536, 28, 18, CORAL),
        _path('M393 581H485M396 590H487', 'none', INK, 3),
        _path('M480 335V367M470 345L480 335L490 345', 'none', TEAL, 3),
    ]
    return ''.join(s)


def _charcoal_rain():
    # Three pressure values in a rainy reflection, with the drawing charcoal.
    s = [
        _rect(90, 308, 331, 330, PAPER),
        _rect(119, 339, 269, 235, BLUE),
        _path('M130 537V388H161V493H181V413H214V518H237V373H273V500H299V417H335V524H376V559H130Z', INK),
        _path('M142 339V574M247 339V574M370 339V574M119 461H388', 'none', PAPER, 12),
        _path('M153 481L142 506M182 362L174 383M226 392L217 418M292 353L283 377M323 477L314 506M346 383L337 406', 'none', PAPER, 3),
        _line(136, 595, 196, 595, INK, 11), _line(221, 595, 281, 595, TEAL, 7),
        _line(306, 595, 366, 595, BLUE, 3),
        _path('M422 357L447 348L510 579L484 589Z', INK),
        _path('M484 589L507 608L510 579Z', CORAL),
        _line(434, 365, 488, 567, PAPER, 3),
        _path('M441 626L474 640L457 662L427 648Z', INK),
        _circle(407, 646, 4, INK), _circle(484, 658, 3, INK), _circle(425, 667, 2, INK),
    ]
    return ''.join(s)


def _underpass_fieldnotes():
    # Repeating arcade openings and a notebook of small observations.
    s = [
        _path('M81 307H499V559H458V406A65 65 0 0 0 328 406V559H285V416A75 75 0 0 0 135 416V559H81Z', TEAL),
        _path('M136 558V417A74 74 0 0 1 284 417V558H248V431A37 37 0 0 0 174 431V558Z', CORAL),
        _path('M328 559V406A65 65 0 0 1 458 406V559H429V417A36 36 0 0 0 357 417V559Z', BLUE),
        _line(83, 323, 499, 323, PAPER, 3),
        _rect(164, 421, 72, 32, YELLOW), _line(178, 437, 224, 437, INK, 4),
        _path('M148 574L233 574M127 598L249 598M101 630L264 630', 'none', INK, 3),
        _circle(169, 586, 8, CORAL), _circle(205, 613, 8, CORAL), _circle(234, 645, 8, CORAL),
        _path('M299 485L510 510L489 668L278 643Z', PAPER, INK, 3),
        _line(315, 488, 294, 646, CORAL, 3),
        _path('M336 537L363 515L390 543M342 540V562H383V545', 'none', TEAL, 4),
        _path('M418 534H479M416 549H463M413 564H472', 'none', INK, 3),
        _path('M330 601Q340 579 350 601T370 601T390 601', 'none', BLUE, 4),
        _path('M411 598H469M408 613H449M405 628H460', 'none', INK, 3),
    ]
    return ''.join(s)


def _radio_collage():
    # An imaginary broadcast sleeve assembled from torn paper and radio forms.
    s = [
        _rect(91, 330, 347, 317, CORAL, extra='transform="rotate(-6 264 488)"'),
        _path('M120 308H447V626H120Z', PAPER),
        _path('M138 331L423 349L416 602L157 611L150 551L139 549L145 467L133 449Z', TEAL),
        _circle(249, 476, 90, BLUE), _circle(249, 476, 58, PAPER),
        _circle(249, 476, 27, CORAL), _circle(249, 476, 7, INK),
        _path('M211 370L231 387L212 405L230 422L210 438L195 421L178 405L194 387Z', CORAL),
        _rect(300, 378, 112, 34, YELLOW, extra='transform="rotate(-9 356 395)"'),
        _path('M317 394H331M340 390H354M364 387H387', 'none', INK, 4),
        _path('M349 447Q381 474 349 501M367 430Q418 474 367 518', 'none', PAPER, 6),
        _path('M168 564L194 545L209 565L236 546L253 566L282 546L300 566L329 547L349 568L383 548', 'none', CORAL, 9),
        _path('M459 338L521 352L506 416L476 399L449 402Z', BLUE),
        _path('M463 550L520 568L490 638L440 611Z', YELLOW),
        _line(467, 575, 496, 585, INK, 3), _line(461, 590, 485, 598, INK, 3),
    ]
    return ''.join(s)


def _tea_vessels():
    # A well-kept cup and its small memory card; no drink service is implied.
    s = [
        _ellipse(310, 635, 170, 24, CORAL),
        _path('M208 404H408V555Q408 611 310 611Q208 611 208 555Z', BLUE),
        _path('M405 434H443Q493 434 493 484Q493 538 441 538H406', 'none', BLUE, 24),
        _ellipse(308, 404, 100, 28, INK), _ellipse(308, 402, 85, 18, PAPER),
        _path('M221 529Q310 573 395 529V558Q305 603 221 558Z', TEAL),
        _path('M241 455V509M253 448V476', 'none', PAPER, 5),
        _path('M346 389L357 402L368 391', 'none', CORAL, 4),
        _rect(78, 307, 131, 157, PAPER, extra='transform="rotate(-9 143 385)"'),
        _path('M105 350H168V397Q168 422 136 422Q105 422 105 397Z', CORAL),
        _path('M168 361Q202 358 196 383Q194 398 168 394', 'none', CORAL, 8),
        _line(100, 439, 184, 439, INK, 3),
        _path('M405 297H474L498 320L474 371H405Z', YELLOW),
        _circle(477, 321, 5, PAPER),
        _path('M479 321Q536 347 474 407Q461 420 453 438', 'none', INK, 3),
        _path('M419 319H455M419 335H464M419 351H447', 'none', INK, 3),
    ]
    return ''.join(s)


def _shoes_at_the_door():
    s = [
        _rect(224, 288, 265, 316, TEAL), _rect(244, 309, 224, 294, PAPER),
        _path('M244 309L403 340V630L244 603Z', CORAL),
        _path('M270 340L375 361V571L270 552Z', 'none', INK, 3),
        _circle(376, 475, 10, YELLOW),
        _path('M84 600H481L518 659H117Z', BLUE),
        _path('M112 615H484M124 634H495', 'none', PAPER, 3),
        _path('M145 625Q168 590 204 591L240 624Q247 643 230 648H151Q136 642 145 625Z', TEAL),
        _path('M275 630Q301 594 333 599L362 632Q370 649 352 654H281Q266 649 275 630Z', INK),
        _path('M178 611L207 617M170 620L218 628M307 617L338 624M297 629L346 636', 'none', PAPER, 4),
        _path('M97 566V468H183V566M97 490H183M101 566V605M178 566V590', 'none', INK, 7),
        _rect(90, 550, 101, 19, YELLOW),
        _path('M110 535V435Q136 400 163 435V535Z', TEAL),
        _path('M125 438V425Q139 407 153 427V438', 'none', PAPER, 5),
    ]
    return ''.join(s)


def _monotype_morning():
    # The lifted sheet exposes a scratched ink plate and its mirror impression.
    s = [
        _rect(84, 363, 299, 230, INK), _rect(97, 376, 274, 203, TEAL),
        _path('M123 550Q219 502 287 404M201 510Q152 494 158 452Q206 465 201 510M235 474Q248 415 304 423Q289 469 235 474', 'none', PAPER, 6),
        _path('M242 304L492 327L474 545Q378 595 287 530Z', PAPER, INK, 3),
        _path('M276 348L465 364L448 508Q382 544 314 509Z', BLUE),
        _path('M429 482Q366 439 308 370M373 441Q418 427 420 386Q376 396 373 441M347 409Q340 361 292 365', 'none', PAPER, 6),
        _path('M287 530Q367 549 383 582Q329 583 287 530Z', CORAL),
        _path('M105 627H358', 'none', INK, 3),
        _rect(387, 596, 115, 37, CORAL, 6),
        _path('M400 633V643H488V633M444 643V669', 'none', INK, 7),
        _path('M112 627L132 604L310 607L323 627Z', YELLOW),
        _line(140, 615, 289, 618, INK, 3),
    ]
    return ''.join(s)


def _window_light():
    s = [
        _rect(87, 290, 180, 238, TEAL), _rect(102, 307, 149, 203, BLUE),
        _path('M251 322L521 547L332 610L175 420Z', YELLOW),
        _path('M104 405H251M178 306V510', 'none', PAPER, 10),
        _path('M198 549H514L483 630H151Z', PAPER),
        _ellipse(367, 593, 109, 17, CORAL),
        _path('M355 429H383V466L401 487V573Q366 594 333 573V487L355 466Z', TEAL),
        _rect(349, 420, 40, 17, INK, 3),
        _path('M367 469V550', 'none', PAPER, 5),
        _path('M252 497Q223 514 231 550Q247 579 276 568Q309 559 300 530Q296 511 278 496Q267 479 252 497Z', CORAL),
        _path('M264 496Q266 478 279 474', 'none', INK, 5),
        _path('M443 434L502 461L475 561L417 539Z', PAPER, INK, 3),
        _rect(74, 514, 87, 153, INK, 10), _rect(82, 533, 71, 111, BLUE, 2),
        _path('M92 614H145V635H92Z', PAPER), _circle(105, 608, 13, CORAL),
        _path('M127 571H137V585L144 594V619H120V594L127 585Z', TEAL),
        _circle(118, 656, 5, PAPER),
    ]
    return ''.join(s)


def _many_scripts():
    # A hung notice with generous, differently aligned lines of greeting.
    s = [
        _line(181, 285, 181, 351, INK, 4), _line(426, 285, 426, 351, INK, 4),
        _rect(98, 334, 417, 254, TEAL), _rect(112, 347, 389, 229, PAPER),
        _circle(181, 354, 5, INK), _circle(426, 354, 5, INK),
        _text(138, 409, 'WELCOME', 36, TEAL, 'letter-spacing="3"'),
        _text(143, 472, '欢迎', 43, BLUE, 'style="font-family:Arial,\'Noto Sans CJK SC\',sans-serif"'),
        _text(467, 538, 'أهلاً', 47, TEAL, 'text-anchor="end" style="font-family:Arial,\'Noto Sans Arabic\',sans-serif"'),
        _path('M269 457H463M450 448L463 457L450 466', 'none', CORAL, 5),
        _path('M149 520H322M163 511L149 520L163 529', 'none', CORAL, 5),
        _path('M128 627H288L306 654H112Z', CORAL),
        _path('M341 615H482V655H341Z', YELLOW),
        _line(356, 633, 463, 633, INK, 4), _line(356, 643, 427, 643, INK, 3),
        _path('M141 640H252M178 630V650M224 630V650', 'none', INK, 3),
    ]
    return ''.join(s)


def _rain_talk():
    # One shared umbrella sits above a map connecting three covered stops.
    s = [
        _path('M135 429Q299 255 463 429Q407 396 354 429Q301 397 245 429Q188 396 135 429Z', BLUE),
        _path('M245 429Q256 333 299 319Q342 332 354 429', 'none', PAPER, 4),
        _path('M299 315V516Q299 549 331 549Q356 549 356 524', 'none', INK, 8),
        _path('M92 501L249 481L498 516L509 648L315 672L92 635Z', PAPER, INK, 3),
        _path('M137 601L217 601L254 555L350 620L448 576', 'none', CORAL, 10, 'stroke-dasharray="12 9"'),
        _path('M115 577L145 548L175 577M121 577V603H169V577', 'none', TEAL, 7),
        _path('M265 576L302 545L339 576M274 578V603M330 578V610', 'none', TEAL, 7),
        _path('M413 558L446 530L480 558M420 558V584H473V558', 'none', TEAL, 7),
        _path('M87 356L72 384M123 299L110 325M493 337L479 364M529 399L516 425M101 438L85 467M490 457L477 480', 'none', BLUE, 4),
        _circle(198, 644, 5, BLUE), _circle(380, 645, 5, BLUE),
    ]
    return ''.join(s)


def _paper_mobiles():
    # Three cut forms balanced on two rods; the central knot is visible.
    s = [
        _line(292, 278, 292, 340, INK, 3),
        _line(122, 359, 396, 329, INK, 7),
        _circle(292, 340, 7, CORAL),
        _line(147, 356, 147, 477, INK, 3),
        _line(378, 332, 378, 418, INK, 3),
        _line(310, 403, 496, 454, INK, 6),
        _circle(378, 421, 5, CORAL),
        _line(330, 409, 330, 470, INK, 3),
        _line(473, 448, 473, 546, INK, 3),
        _circle(147, 536, 59, BLUE),
        _path('M147 477V595A59 59 0 0 0 147 477Z', TEAL),
        _path('M330 470L390 570H270Z', CORAL),
        _path('M433 546H513V615A40 40 0 0 1 433 615Z', TEAL),
        _path('M452 546H494V615A21 21 0 0 1 452 615Z', YELLOW),
        _path('M240 616L266 638L233 662L211 642Z', YELLOW),
        _path('M296 630L341 640L326 665Z', CORAL),
        _line(97, 655, 169, 655, INK, 2),
    ]
    return ''.join(s)


def _snack_wrappers():
    # Two unbranded wrappers retain their crimping, window and label typography.
    s = [
        _path('M84 373L95 363L107 373L119 363L131 373L143 363L155 373L167 363L179 373L191 363L203 373L215 363L227 373L239 363L251 373L263 363L275 373L287 363L299 373L311 363L323 373V543L311 533L299 543L287 533L275 543L263 533L251 543L239 533L227 543L215 533L203 543L191 533L179 543L167 533L155 543L143 533L131 543L119 533L107 543L95 533L84 543Z', CORAL),
        _rect(97, 388, 213, 130, PAPER),
        _ellipse(203, 453, 74, 47, TEAL),
        _path('M182 433L203 423L224 435L230 460L204 479L180 464Z', YELLOW),
        _circle(194, 443, 4, INK), _circle(214, 456, 4, INK), _circle(199, 462, 3, INK),
        _path('M348 306L359 317L371 306L383 317L395 306L407 317L419 306L431 317L443 306L455 317L467 306L479 317L491 306V586L479 575L467 586L455 575L443 586L431 575L419 586L407 575L395 586L383 575L371 586L359 575L348 586Z', BLUE),
        _rect(363, 339, 113, 216, YELLOW),
        _path('M385 366H453V419H385Z', TEAL),
        _line(395, 383, 444, 383, PAPER, 4), _line(395, 399, 433, 399, PAPER, 4),
        _path('M389 445L455 478L434 521L369 488Z', CORAL),
        _path('M390 461L437 484M384 475L431 498', 'none', PAPER, 4),
        _rect(135, 579, 184, 77, PAPER, extra='transform="rotate(-5 227 618)"'),
        _line(153, 604, 291, 592, INK, 3), _line(155, 623, 274, 613, INK, 3),
        _line(155, 641, 243, 633, INK, 3),
    ]
    return ''.join(s)


def _book_jackets():
    # An accordion jacket opens around a tiny book; dotted lines mark its folds.
    s = [
        _path('M86 389L157 362L270 389L310 375L443 397L517 363V605L443 638L310 614L270 632L157 605L86 632Z', PAPER, INK, 3),
        _path('M157 362L270 389V632L157 605Z', CORAL),
        _path('M310 375L443 397V638L310 614Z', BLUE),
        _path('M270 389L310 375V614L270 632Z', TEAL),
        _line(157, 362, 157, 605, INK, 2, 'stroke-dasharray="6 6"'),
        _line(443, 397, 443, 638, INK, 2, 'stroke-dasharray="6 6"'),
        _path('M175 421L249 437M175 440L240 454M175 459L249 475M175 488L232 500', 'none', INK, 3),
        _circle(378, 472, 37, YELLOW),
        _path('M327 575L363 503L395 552L426 524V611L327 593Z', PAPER),
        _path('M327 575L363 503L365 599L327 593Z', CORAL),
        _line(287, 435, 287, 550, PAPER, 5),
        _path('M198 309L339 290L393 310L251 332Z', PAPER, INK, 3),
        _path('M251 332L393 310V365L251 389Z', TEAL),
        _path('M198 309L251 332V389L198 365Z', CORAL),
        _path('M210 324L244 339M210 334L244 349M210 344L244 359', 'none', PAPER, 3),
    ]
    return ''.join(s)


def _skipping_song():
    # A playground tune is recalled through hopscotch, skipping rope and notes.
    s = [
        _path('M130 643Q63 508 120 400Q159 326 249 341Q319 353 337 409', 'none', CORAL, 10),
        _path('M339 410Q382 560 493 618', 'none', CORAL, 10),
        _line(123, 621, 138, 660, TEAL, 19), _line(478, 608, 513, 632, TEAL, 19),
        _path('M226 586H335L352 653H208Z', YELLOW, INK, 3),
        _path('M157 526H280V582H173Z', PAPER, INK, 3),
        _path('M280 526H405L389 582H280Z', BLUE, INK, 3),
        _path('M240 470H324L335 522H227Z', CORAL, INK, 3),
        _path('M194 422H281V466H208Z', PAPER, INK, 3),
        _path('M281 422H366L353 466H281Z', YELLOW, INK, 3),
        _path('M242 416Q239 359 281 359Q324 359 322 416Z', TEAL),
        _text(269, 630, '1', 35), _text(216, 565, '2', 27), _text(332, 565, '3', 27, PAPER),
        _text(269, 506, '4', 25),
        _path('M410 353V302L472 286V335', 'none', INK, 8),
        _ellipse(398, 355, 18, 12, INK), _ellipse(460, 336, 18, 12, INK),
        _line(410, 317, 472, 301, INK, 8),
        _path('M465 428V379L496 393', 'none', BLUE, 6), _ellipse(454, 429, 16, 11, BLUE),
    ]
    return ''.join(s)


def _table_games():
    # A shared board, counters, rule cards and a die, with no stakes or prizes.
    s = [
        _path('M80 449L296 319L518 447L301 583Z', TEAL),
        _path('M80 449V468L300 603L518 467V447L301 583Z', INK),
        _path('M118 449L296 342L480 448L301 560Z', PAPER),
        _path('M162 422L346 531M207 395L390 504M252 369L436 476M162 477L343 370M207 505L388 397M253 533L434 423', 'none', TEAL, 3),
        _circle(206, 451, 22, CORAL), _ellipse(206, 448, 22, 13, YELLOW),
        _circle(297, 397, 20, TEAL), _ellipse(297, 393, 20, 12, BLUE),
        _circle(344, 475, 21, TEAL), _ellipse(344, 471, 21, 13, BLUE),
        _circle(390, 446, 21, CORAL), _ellipse(390, 442, 21, 13, YELLOW),
        _path('M105 548L228 575L207 665L84 638Z', CORAL),
        _path('M124 534L246 561L226 652L104 625Z', PAPER, INK, 2),
        _path('M134 562L219 581M129 580L210 598M125 598L187 612', 'none', TEAL, 4),
        _rect(421, 580, 70, 70, CORAL, 8),
        _circle(438, 598, 5, INK), _circle(474, 598, 5, INK),
        _circle(456, 615, 5, INK), _circle(438, 633, 5, INK), _circle(474, 633, 5, INK),
        _path('M304 639Q343 660 377 627M364 631L381 623L380 641', 'none', TEAL, 4),
    ]
    return ''.join(s)


def _listening_drawings():
    # Sound textures turn into three different drawing marks on one sheet.
    s = [
        _rect(231, 352, 278, 291, PAPER, extra='transform="rotate(4 370 497)"'),
        _path('M95 421V383A83 83 0 0 1 261 383V421', 'none', INK, 17),
        _rect(79, 402, 43, 96, TEAL, 17), _rect(233, 402, 42, 96, TEAL, 17),
        _rect(96, 417, 18, 66, CORAL, 7), _rect(241, 417, 18, 66, CORAL, 7),
        _path('M102 498Q92 584 187 584H267', 'none', INK, 4),
        _path('M145 435Q156 413 167 435T190 435T213 435', 'none', BLUE, 6),
        _path('M280 425Q306 390 332 424T384 424T439 424L474 439', 'none', BLUE, 6),
        _path('M283 482L301 474L319 494L338 477L358 499L378 482L399 504L420 487L444 507L469 495', 'none', CORAL, 6),
        _path('M288 550Q335 511 382 550T474 550', 'none', TEAL, 6, 'stroke-dasharray="2 13" stroke-linecap="round"'),
        _path('M339 619L370 632L436 572L446 544L418 552Z', YELLOW, INK, 3),
        _path('M446 544L438 565L426 555Z', INK),
        _line(360, 616, 422, 563, INK, 3),
        _circle(159, 645, 20, BLUE), _path('M159 631V659M146 645H172', 'none', PAPER, 3),
    ]
    return ''.join(s)


def _repair_margin():
    # A folded signature, patterned endpaper and an unfinished binding thread.
    s = [
        _path('M124 337Q214 321 299 354Q393 321 478 347V624Q391 601 299 636Q211 604 124 627Z', CORAL),
        _path('M139 347Q222 337 298 365V620Q219 591 139 613Z', PAPER),
        _path('M298 365Q385 335 463 357V610Q383 589 298 620Z', TEAL),
        _path('M331 386L379 370L391 420L343 431Z', BLUE),
        _path('M410 385L444 395L430 441L396 433Z', CORAL),
        _path('M325 463L373 452L384 503L337 514Z', YELLOW),
        _path('M408 466L447 484L426 526L389 508Z', PAPER),
        _path('M327 545L375 531L388 578L340 591Z', CORAL),
        _path('M411 554L445 549L449 584L417 590Z', BLUE),
        _path('M166 403Q216 394 272 411M166 429Q216 420 272 437M166 455Q216 446 253 459', 'none', INK, 3),
        _path('M176 522L251 509L262 561L187 574Z', YELLOW),
        _path('M185 542L244 531M188 553L229 546', 'none', TEAL, 3),
        _line(298, 365, 298, 620, INK, 3),
    ]
    for y in [391, 446, 501, 557, 601]:
        s += [_circle(293, y, 4, INK), _circle(306, y, 4, INK), _line(293, y, 306, y, CORAL, 3)]
    s += [
        _path('M305 602Q362 662 422 646Q456 637 477 660', 'none', CORAL, 4),
        _line(436, 593, 496, 665, INK, 4),
        _path('M438 597L446 607', 'none', PAPER, 2),
        _path('M72 558L109 537L120 590L90 611Z', BLUE),
        _path('M104 645L164 628L173 656L116 672Z', YELLOW),
    ]
    return ''.join(s)


_ARTWORK = {
    'demo-v2-e-two-colour-saturday': _two_colour_saturday,
    'demo-v2-e-riso-night-repeat': _riso_night_repeat,
    'demo-v2-e-words-table-repeat': _words_table_repeat,
    'demo-v2-e-photo-walk-repeat': _photo_walk_repeat,
    'demo-v3-campus-e-lantern-shadows': _lantern_shadows,
    'demo-v3-campus-e-detour-maps': _detour_maps,
    'demo-v3-campus-e-charcoal-rain': _charcoal_rain,
    'demo-v3-campus-e-underpass-fieldnotes': _underpass_fieldnotes,
    'demo-v3-campus-e-radio-collage': _radio_collage,
    'demo-v3-campus-e-tea-vessels': _tea_vessels,
    'demo-v3-campus-e-shoes-at-the-door': _shoes_at_the_door,
    'demo-v3-campus-e-monotype-morning': _monotype_morning,
    'demo-v3-campus-e-window-light': _window_light,
    'demo-v3-campus-e-many-scripts': _many_scripts,
    'demo-v3-campus-e-rain-talk': _rain_talk,
    'demo-v3-campus-e-paper-mobiles': _paper_mobiles,
    'demo-v3-campus-e-snack-wrappers': _snack_wrappers,
    'demo-v3-campus-e-book-jackets': _book_jackets,
    'demo-v3-campus-e-skipping-song': _skipping_song,
    'demo-v3-campus-e-table-games': _table_games,
    'demo-v3-campus-e-listening-drawings': _listening_drawings,
    'demo-v3-campus-e-repair-margin': _repair_margin,
}

SUPPORTED_IDS = tuple(_ARTWORK)


def artwork(slug: str) -> str | None:
    """Return this event's central SVG scene, or None for an unowned event."""
    draw = _ARTWORK.get(slug)
    return draw() if draw else None
