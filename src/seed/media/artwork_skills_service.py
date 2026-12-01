"""Original cut-paper scenes for the Skills and Volunteering event posters.

Only the central illustration is returned. The poster generator owns the frame,
event lettering and background. All coordinates use the 600 by 800 poster canvas.
"""

from __future__ import annotations

from collections.abc import Callable

INK = '#162720'
PAPER = '#FFFCF5'
TEAL = '#005B55'
CORAL = '#EB8C76'
BLUE = '#187C9D'
YELLOW = '#F0C755'


def _path(d: str, fill: str = 'none', stroke: str = '', width: int = 4,
          extra: str = '') -> str:
    outline = f' stroke="{stroke}" stroke-width="{width}"' if stroke else ''
    return f'<path d="{d}" fill="{fill}"{outline} {extra}/>'


def _rect(x: int, y: int, w: int, h: int, fill: str, radius: int = 0,
          extra: str = '') -> str:
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" '
            f'rx="{radius}" fill="{fill}" {extra}/>')


def _circle(x: int, y: int, r: int, fill: str, extra: str = '') -> str:
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" {extra}/>'


def _ellipse(x: int, y: int, rx: int, ry: int, fill: str, extra: str = '') -> str:
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" {extra}/>'


def _line(x1: int, y1: int, x2: int, y2: int, colour: str = INK,
          width: int = 4, extra: str = '') -> str:
    return _path(f'M{x1} {y1}L{x2} {y2}', stroke=colour, width=width, extra=extra)


def _group(parts: list[str], transform: str = '') -> str:
    attr = f' transform="{transform}"' if transform else ''
    return f'<g{attr}>' + ''.join(parts) + '</g>'


def _check(x: int, y: int, colour: str = TEAL, size: int = 16) -> str:
    return _path(f'M{x} {y}l{size // 3} {size // 3} {size} -{size}',
                 stroke=colour, width=5)


def _button(x: int, y: int, r: int, colour: str) -> str:
    return _group([
        _circle(x, y, r, colour),
        _circle(x, y, r - 8, 'none', f'stroke="{PAPER}" stroke-width="2"'),
        *[_circle(x + dx, y + dy, 4, PAPER) for dx in (-7, 7) for dy in (-7, 7)],
    ])


def _can(x: int, y: int, colour: str, width: int = 55, height: int = 92) -> str:
    return _group([
        _rect(x, y, width, height, colour),
        _ellipse(x + width // 2, y, width // 2, 9, PAPER,
                 f'stroke="{colour}" stroke-width="4"'),
        _ellipse(x + width // 2, y + height, width // 2, 9, colour),
        _rect(x + 7, y + 24, width - 14, 38, PAPER),
        _path(f'M{x + 16} {y + 48}q10 -20 24 -14q-4 21 -24 14', TEAL),
    ])


def _spool(x: int, y: int, colour: str) -> str:
    return _group([
        _rect(x + 9, y, 59, 73, colour),
        _rect(x, y - 8, 77, 17, INK, 3),
        _rect(x, y + 65, 77, 17, INK, 3),
        *[_line(x + 14, y + n, x + 63, y + n, PAPER, 2) for n in (19, 29, 39, 49)],
    ])


def _repair_practice() -> str:
    # A stitch sampler stretched in a wooden hoop, with a working needle.
    parts = [
        _rect(245,292,62,39,INK,5), _rect(229,303,94,12,YELLOW,3),
        _circle(276,468,165,YELLOW), _circle(276,468,149,BLUE),
        _circle(276,468,156,'none',f'stroke="{INK}" stroke-width="3"'),
        _rect(171,389,207,153,TEAL),
        _line(174,416,375,416,PAPER,5,'stroke-dasharray="14 10"'),
        _line(174,453,375,453,CORAL,6,'stroke-dasharray="9 8"'),
        _path('M177 490l18 16 18-16 18 16 18-16 18 16 18-16 18 16 18-16 18 16 18-16',
              stroke=PAPER,width=4),
        _path('M359 451C466 462 495 327 437 332C399 335 412 381 460 370',
              stroke=CORAL,width=5),
        _path('M457 354L414 489L467 359Z',INK),
        _ellipse(457,367,3,10,PAPER,'transform="rotate(18 457 367)"'),
        _spool(435,571,CORAL),
        _path('M452 651C408 674 401 626 374 647',stroke=TEAL,width=4),
    ]
    return _group(parts)


def _mending_repeat() -> str:
    # Darning a sock makes the open mending table distinct from shirt repairs.
    sock = [
        _path('M238 298H392V492L481 569Q519 609 479 642Q458 661 417 646L229 563Q194 547 211 506L238 437Z',BLUE),
        _rect(238,299,154,49,TEAL),
        *[_line(x,307,x,339,PAPER,3) for x in range(249,385,17)],
        _path('M232 454Q276 473 301 526L265 579L229 563Q194 547 211 506Z',CORAL),
        *[_path(f'M{226 + i * 12} {473 + i * 4}l-11 52',stroke=PAPER,width=3)
          for i in range(5)],
        _path('M217 499L278 514M214 515L282 531M215 532L274 546',stroke=PAPER,width=3),
        _path('M447 540L423 648',stroke=TEAL,width=15),
    ]
    return _group([
        _group(sock,'translate(0 4) rotate(-9 334 469)'),
        _spool(79,531,YELLOW),
        _path('M119 535C70 431 143 364 187 414S135 505 249 500',stroke=CORAL,width=5),
        _path('M221 459L271 531L213 467Z',INK),
        _line(219,468,226,478,PAPER,2),
        _button(122,326,32,TEAL),
    ])


def _pantry_sorting() -> str:
    # Three open sorting trays, each with its own kind of pantry staple.
    parts = []
    for x, colour in ((78,TEAL),(239,BLUE),(400,CORAL)):
        parts.extend([
            _path(f'M{x} 490h127l18 45v112H{x - 5}V535Z',colour),
            _path(f'M{x} 490h127l-11 30H{x + 11}Z',INK),
            _rect(x + 22,558,82,47,PAPER),
            _check(x + 48,585,colour,18),
        ])
    parts.extend([
        _can(95,373,YELLOW,51,104), _can(146,390,CORAL,45,92),
        _path('M265 367h73l-7 25 18 114h-94l17-114Z',PAPER,TEAL,3),
        _path('M294 472v-47m0 25q-22 0-20-18q18 0 20 18m0-10q22-1 21-19q-20 1-21 19',stroke=TEAL,width=3),
        _path('M423 379h66l17 130h-99Z',YELLOW),
        _rect(421,435,68,30,PAPER),
        _line(430,452,479,452,TEAL,4),
        _path('M129 330h139m-16-12 16 12-16 12M330 330h139m-16-12 16 12-16 12',stroke=INK,width=4),
        _circle(126,314,6,CORAL), _circle(301,314,6,TEAL), _circle(464,314,6,BLUE),
    ])
    return _group(parts)


def _pantry_evening() -> str:
    # A packing station under a simple task lamp, with filled carry bags.
    return _group([
        _line(89,655,519,655,INK,5),
        _path('M89 651L125 410L206 318',stroke=INK,width=8),
        _circle(125,410,13,CORAL),
        _path('M189 301l66 38-59 82-87-48Z',YELLOW),
        _path('M117 376l75 40',stroke=INK,width=5),
        _path('M245 417V379q0-47 41-47t41 47v38',stroke=TEAL,width=12),
        _path('M195 407h181v237H195Z',CORAL),
        _path('M376 407l37 31v206h-37Z',TEAL),
        _rect(214,474,140,100,PAPER),
        _path('M249 527q-20-33 4-38q18-4 31 17q14-21 31-17q24 8 2 39l-33 28Z',TEAL),
        _path('M406 487v-50q0-36 31-36t31 36v50',stroke=BLUE,width=10),
        _path('M386 480h128v167H386Z',YELLOW),
        _rect(400,524,99,55,PAPER),
        _line(417,542,482,542,TEAL,4),
        _line(417,558,463,558,TEAL,4),
        _path('M469 304a32 32 0 1 0 40 40a37 37 0 0 1-40-40Z',BLUE),
    ])


def _garden_repeat() -> str:
    # A shared raised planter, a plant marker and a can pouring onto seedlings.
    parts = [
        _rect(103,529,291,106,CORAL),
        _path('M103 529l24-31h244l23 31Z',INK),
        _rect(121,635,23,37,TEAL), _rect(353,635,23,37,TEAL),
        _line(125,557,372,557,PAPER,3),
        _line(125,604,372,604,PAPER,3),
        _line(194,513,194,399,TEAL,7),
        _path('M193 455q-75-6-66-65q65 3 66 65M195 430q59-9 65-62q-61-1-65 62',TEAL),
        _line(284,517,284,447,BLUE,6),
        _path('M284 490q-54-1-52-44q47-4 52 44M285 471q48-4 53-43q-47-3-53 43',BLUE),
        _path('M338 528V433h39v44h-39',stroke=INK,width=4),
        _rect(325,415,65,49,PAPER),
        _line(336,433,377,433,TEAL,3), _line(336,447,364,447,TEAL,3),
        _path('M359 322h110v108q-55 24-110-1Z',YELLOW),
        _path('M467 340h21q57 0 33 67q-12 24-52 14',stroke=TEAL,width=11),
        _path('M361 368l-64-45-17 17 79 77Z',YELLOW),
        _path('M279 332l21-18',stroke=TEAL,width=12),
        _line(284,343,269,362,BLUE,3), _line(276,348,257,376,BLUE,3),
        _line(294,348,284,375,BLUE,3),
    ]
    return _group(parts)


def _cable_bag() -> str:
    # Broad cable loops gathered by a removable snap wrap.
    return _group([
        _path('M344 599C149 665 125 588 140 428C153 300 356 291 409 398C468 516 424 622 344 599',
              stroke=TEAL,width=15),
        _path('M334 584C178 635 167 554 178 431C188 333 335 331 371 412C416 510 397 604 334 584',
              stroke=BLUE,width=13),
        _path('M323 568C210 606 209 535 217 432C224 368 309 367 334 428C369 504 361 582 323 568',
              stroke=CORAL,width=12),
        _path('M133 456L400 437L410 512L142 532Z',YELLOW),
        _path('M154 465L383 448M157 519L388 502',stroke=INK,width=2,
              extra='stroke-dasharray="7 7"'),
        _circle(357,477,17,PAPER), _circle(357,477,7,INK),
        _path('M347 605C429 645 465 607 477 543V382',stroke=TEAL,width=13),
        _rect(455,328,43,69,TEAL,6), _rect(462,297,29,35,INK,3),
        _line(469,306,469,324,PAPER,4), _line(482,306,482,324,PAPER,4),
        _path('M139 441C82 446 95 369 98 361',stroke=CORAL,width=11),
        _rect(82,313,34,54,CORAL,5), _rect(89,288,20,28,INK,3),
    ])


def _tote_clinic() -> str:
    # The load-bearing box-and-cross stitching is visible on the strap ends.
    return _group([
        _path('M203 444V367q0-75 81-75t81 75v77',stroke=TEAL,width=29),
        _path('M202 444V367q0-75 82-75t81 75v77',stroke=PAPER,width=3),
        _path('M125 402h321l-21 245H145Z',TEAL),
        _path('M145 628h278',stroke=PAPER,width=3,
              extra='stroke-dasharray="7 7"'),
        _rect(177,403,54,97,CORAL), _rect(337,403,54,97,CORAL),
        _rect(185,418,38,64,'none',extra=f'stroke="{PAPER}" stroke-width="3" stroke-dasharray="5 4"'),
        _path('M186 419l36 62M222 419l-36 62',stroke=PAPER,width=3,
              extra='stroke-dasharray="5 4"'),
        _rect(345,418,38,64,'none',extra=f'stroke="{PAPER}" stroke-width="3" stroke-dasharray="5 4"'),
        _path('M346 419l36 62M382 419l-36 62',stroke=PAPER,width=3,
              extra='stroke-dasharray="5 4"'),
        _path('M381 447C508 476 538 374 482 352C434 333 432 413 490 405',
              stroke=CORAL,width=5),
        _path('M490 386L463 517L480 388Z',INK),
        _line(484,396,481,411,PAPER,2),
        _rect(215,548,133,48,PAPER),
        _line(238,572,324,572,TEAL,4),
    ])


def _quiet_recording() -> str:
    phone = [
        _rect(110,319,174,303,INK,19), _rect(123,345,148,238,PAPER,5),
        _line(172,333,220,333,PAPER,4), _circle(197,603,8,CORAL),
        _circle(197,411,36,CORAL),
        _rect(188,385,18,38,TEAL,9),
        _path('M176 408v5q0 22 21 22t21-22v-5M197 435v13M185 448h24',stroke=TEAL,width=4),
        *[_line(143 + i * 12,510-h,143 + i * 12,510+h,BLUE,5)
          for i,h in enumerate((8,17,27,12,35,22,11,26,8))],
        _circle(197,563,8,TEAL),
    ]
    return _group([
        _group(phone,'rotate(-7 197 470)'),
        _path('M343 433h114v151q-57 28-114 0Z',BLUE),
        _ellipse(400,433,57,16,PAPER,f'stroke="{BLUE}" stroke-width="5"'),
        _path('M456 463h22q53 0 40 54q-9 31-62 25',stroke=BLUE,width=17),
        _path('M370 424l88-106',stroke=INK,width=7),
        _ellipse(462,312,13,24,YELLOW,'transform="rotate(38 462 312)"'),
        _path('M317 405q-23-37 2-74M334 394q-15-26 2-51',stroke=CORAL,width=5),
        _line(331,627,517,627,INK,3),
    ])


def _cardboard_joinery() -> str:
    # Two complementary slots above a genuinely crossed, freestanding joint.
    return _group([
        _path('M92 305h140v65h-19v-42h-20v105H92Z',CORAL),
        _path('M330 305h140v128h-56v-82h-20v82h-64Z',YELLOW),
        *[_line(104 + i*14,314,104 + i*14,423,INK,2) for i in range(6)],
        *[_line(341,318+i*14,457,318+i*14,INK,2) for i in range(2)],
        *[_line(428,350+i*14,457,350+i*14,INK,2) for i in range(6)],
        _path('M269 334v65m-12-15 12 15 12-15',stroke=TEAL,width=5),
        _path('M166 449L411 525V656L166 580Z',CORAL),
        _path('M166 449l14-9 245 76-14 9Z',INK),
        _path('M379 437L143 536V664L379 565Z',YELLOW),
        _path('M379 437l13 7-236 99-13-7Z',INK),
        _path('M278 480v46l16-7v-34',stroke=INK,width=3),
        _path('M195 567l41 13m-41 1 41 13m-41 1 41 13',stroke=INK,width=2),
        _path('M310 584l53-22m-53 35 53-22m-53 35 53-22',stroke=INK,width=2),
        _path('M429 577h58m-15-12 15 12-15 12',stroke=TEAL,width=4),
        _circle(492,577,4,TEAL),
    ])


def _bookmarks_offline() -> str:
    # Indexed link cards in a browser window, with a large search lens.
    parts = [
        _rect(89,307,398,284,PAPER,8,extra=f'stroke="{INK}" stroke-width="4"'),
        _rect(89,307,398,48,TEAL,8), _rect(89,336,398,19,TEAL),
        _circle(111,330,5,CORAL), _circle(130,330,5,YELLOW), _circle(149,330,5,PAPER),
        _rect(186,318,276,24,PAPER,5),
        _rect(111,378,99,153,YELLOW),
        _path('M132 378v76l27-20 26 20v-76Z',CORAL),
        _rect(235,379,214,42,BLUE,3),
        _rect(235,437,181,42,TEAL,3),
        _rect(235,495,147,42,CORAL,3),
    ]
    for x,y in ((261,395),(261,454),(261,513)):
        parts += [
            _rect(x,y,22,10,'none',5,f'stroke="{PAPER}" stroke-width="3" transform="rotate(-30 {x} {y})"'),
            _rect(x+14,y-7,22,10,'none',5,f'stroke="{PAPER}" stroke-width="3" transform="rotate(-30 {x+14} {y-7})"'),
        ]
    parts += [
        _circle(417,554,60,YELLOW), _circle(417,554,43,PAPER),
        _circle(417,554,50,'none',f'stroke="{INK}" stroke-width="4"'),
        _line(458,598,506,650,INK,19),
        _line(396,552,433,552,TEAL,4), _line(396,566,420,566,TEAL,4),
        _path('M116 614h172m-15-12 15 12-15 12',stroke=TEAL,width=4),
    ]
    return _group(parts)


def _sheet_clinic() -> str:
    # A ledger with a visible total row and an adding machine.
    parts = [
        _rect(92,317,318,321,PAPER,extra=f'stroke="{INK}" stroke-width="3"'),
        _rect(92,317,318,55,TEAL),
        _rect(110,568,282,49,YELLOW),
        _rect(110,389,105,162,CORAL),
        _line(228,383,228,617,TEAL,3), _line(310,383,310,617,TEAL,3),
        *[_line(110,y,392,y,TEAL,2) for y in (429,470,511,552)],
        *[_line(124,y,194,y,INK,4) for y in (409,449,490,531)],
        *[_line(x,y,x+30,y,TEAL,4) for x in (243,333) for y in (409,449,490,531)],
        _path('M129 582h29l-17 13 17 13h-29',stroke=TEAL,width=4),
        _line(260,594,374,594,TEAL,5),
        _rect(374,434,135,217,BLUE,9),
        _rect(388,449,107,47,PAPER,3),
        _path('M444 464v17m-8-8h16M466 466h17m-17 12h17',stroke=TEAL,width=3),
    ]
    for i in range(3):
        for j in range(3):
            parts.append(_rect(389 + i*37,512 + j*37,27,27,YELLOW if i == 2 else PAPER,2))
    parts += [
        _path('M468 310l19 9-46 100-19-9Z',CORAL),
        _path('M422 410l19 9-24 21Z',INK),
        _line(124,344,301,344,PAPER,6),
    ]
    return _group(parts)


def _zipper_pull() -> str:
    # A magnified working zipper, with a soft cord loop through the slider.
    parts = [
        _path('M111 321h148l38 116v215H111Z',TEAL),
        _path('M484 321H336l-39 116v215h187Z',BLUE),
        _path('M240 324l47 139v187M354 324l-47 139v187',stroke=PAPER,width=5,
              extra='stroke-dasharray="7 7"'),
    ]
    for y in range(339,434,18):
        offset = round((y - 339) / 3)
        parts += [_rect(258+offset,y,18,10,YELLOW), _rect(320-offset,y,18,10,YELLOW)]
    for y in range(510,644,17):
        parts += [_rect(279,y,20,10,YELLOW), _rect(297,y+6,20,10,YELLOW)]
    parts += [
        _path('M271 435h53l13 63h-79Z',INK),
        _rect(282,443,29,34,PAPER,7),
        _path('M293 457C367 415 427 461 408 536C396 581 333 582 328 542C323 500 371 491 382 526',
              stroke=CORAL,width=13),
        _path('M307 459C379 432 414 471 397 527C382 566 344 559 342 538C340 517 362 510 370 528',
              stroke=YELLOW,width=8),
        _path('M364 527l27 5-8 26-27-6Z',CORAL),
        _line(374,550,359,603,CORAL,11), _line(384,552,405,592,YELLOW,8),
        _line(129,622,236,622,PAPER,3),
    ]
    return _group(parts)


def _bag_knots() -> str:
    # A rolled mat tied across a tote, plus the two contrasting cord ends.
    return _group([
        _path('M188 454V382q0-75 70-75t70 75v72',stroke=TEAL,width=22),
        _path('M132 418h279l-14 239H151Z',BLUE),
        _path('M156 636h237',stroke=PAPER,width=3,extra='stroke-dasharray="7 7"'),
        _path('M108 394l324-41q60 5 61 59q-2 45-43 58l-330 35Z',CORAL),
        _ellipse(450,412,42,57,YELLOW,'transform="rotate(-8 450 412)"'),
        _ellipse(451,412,25,37,CORAL,'transform="rotate(-8 451 412)"'),
        _path('M454 389q-25 4-16 33q7 20 25 9',stroke=INK,width=4),
        _path('M240 377C217 411 217 469 247 493C270 513 280 462 253 444C225 423 195 438 194 462C193 486 240 479 260 448',
              stroke=TEAL,width=11),
        _path('M327 367C304 402 307 461 334 483C355 499 368 453 342 434C315 415 286 429 285 453C284 477 329 473 350 438',
              stroke=YELLOW,width=10),
        _path('M251 462C234 523 250 546 226 573M341 452C340 518 371 549 354 584',
              stroke=TEAL,width=9),
        _path('M348 454C394 495 422 508 449 553',stroke=YELLOW,width=9),
        _circle(226,580,7,TEAL), _circle(449,559,7,YELLOW),
    ])


def _patch_a_poncho() -> str:
    # A hooded rain layer with a rounded patch being peeled from its backing.
    return _group([
        _path('M242 368V347q0-54 57-54t57 54v21l153 211-72 55-42-64v78H201v-78l-41 64-72-55Z',BLUE),
        _path('M261 368v-28q0-33 38-33t38 33v28Z',TEAL),
        _path('M280 342q19-12 38 0',stroke=PAPER,width=3),
        _line(299,379,299,467,PAPER,3),
        _circle(299,393,4,YELLOW), _circle(299,416,4,YELLOW),
        _path('M198 630h201',stroke=PAPER,width=3,extra='stroke-dasharray="6 7"'),
        _rect(302,475,100,105,CORAL,23),
        _path('M402 497q-34 17-45-22h22q23 0 23 22Z',PAPER),
        _path('M402 497q-34 17-45-22',stroke=INK,width=3),
        _path('M327 520l17 11-10 12 33 16',stroke=TEAL,width=4,
              extra='stroke-dasharray="5 5"'),
        _path('M90 319l-13 26a15 15 0 1 0 26 0Z',TEAL),
        _path('M460 300l-14 29a16 16 0 1 0 28 0Z',CORAL),
        _path('M496 382l-10 21a12 12 0 1 0 20 0Z',TEAL),
    ])


def _seed_envelopes() -> str:
    # A folding net beside labelled seed envelopes and loose seeds.
    parts = [
        _path('M97 427l77-57 70 57 48 68-48 71-70 54-77-54-42-71Z',YELLOW),
        _rect(97,427,147,139,PAPER),
        _path('M97 427l147 139M244 427L97 566',stroke=CORAL,width=3,
              extra='stroke-dasharray="7 6"'),
        _path('M306 332h152v214H306Z',CORAL),
        _path('M306 332l76 55 76-55',stroke=INK,width=3),
        _rect(325,405,114,102,PAPER),
        _line(382,477,382,435,TEAL,4),
        _path('M382 461q-37-2-36-28q33 0 36 28M383 452q32-1 35-28q-33-1-35 28',TEAL),
        _rect(351,491,142,165,TEAL),
        _path('M351 491l71 52 71-52',stroke=PAPER,width=3),
        _rect(366,563,112,73,PAPER),
        _ellipse(397,599,8,17,CORAL,'transform="rotate(-28 397 599)"'),
        _ellipse(426,599,8,17,YELLOW,'transform="rotate(25 426 599)"'),
        _line(447,584,459,615,TEAL,3),
        _path('M273 596l40 16m-9-17 9 17-18 5',stroke=TEAL,width=4),
    ]
    for x,y,angle in ((110,635,32),(142,656,-20),(175,637,48),(228,649,12)):
        parts.append(_ellipse(x,y,7,13,INK,f'transform="rotate({angle} {x} {y})"'))
    return _group(parts)


def _umbrella_tags() -> str:
    # Folded umbrellas in a lending stand, with a conspicuous return tag.
    return _group([
        _path('M112 398V339q0-35 29-35q28 0 28 28',stroke=INK,width=10),
        _path('M98 393l14-20 17 20 33 167h-84Z',CORAL),
        _path('M112 394v167',stroke=PAPER,width=3),
        _path('M229 398V327q0-32 27-32t27 29',stroke=TEAL,width=10),
        _path('M210 391l19-20 18 20 24 173h-77Z',YELLOW),
        _path('M229 393v169',stroke=INK,width=3),
        _path('M329 425v-44q0-38 28-38t28 30',stroke=BLUE,width=10),
        _path('M312 420l17-23 17 23 26 156h-83Z',BLUE),
        _path('M329 422v151',stroke=PAPER,width=3),
        _path('M80 546h297l-23 109H101Z',TEAL),
        _rect(79,529,299,30,INK),
        *[_line(x,574,x,633,PAPER,3) for x in range(120,344,44)],
        _path('M280 321C366 298 393 337 415 374',stroke=INK,width=3),
        _path('M391 365h97l35 38v166H391Z',PAPER,INK,3),
        _circle(488,396,8,YELLOW),
        _check(416,453,TEAL,35),
        _line(412,507,501,507,TEAL,4), _line(412,526,480,526,TEAL,4),
        _path('M436 600h67m-15-12 15 12-15 12',stroke=CORAL,width=6),
    ])


def _spare_chairs() -> str:
    # A cleaned chair, a polishing cloth, and its attached stock tag.
    return _group([
        _path('M145 620l24-294q2-22 24-22h134q21 0 22 22l17 294',stroke=TEAL,width=14),
        _rect(171,319,171,130,CORAL,7),
        _rect(190,340,133,21,PAPER,3),
        _rect(190,377,133,21,PAPER,3),
        _path('M159 476h194l74 74H123Z',YELLOW),
        _path('M123 550h304v19H123Z',TEAL),
        _path('M147 564l-15 96M400 564l20 96',stroke=TEAL,width=15),
        _path('M224 478l83-9 39 28-73 44-63-26Z',BLUE),
        _path('M224 478l46 18-60 19',stroke=PAPER,width=3),
        _path('M340 330C414 335 413 389 408 409',stroke=INK,width=3),
        _path('M389 397h70l35 34v116H389Z',PAPER,INK,3),
        _circle(451,425,7,YELLOW), _check(408,475,TEAL,25),
        _line(405,512,477,512,TEAL,3),
        _path('M100 382v36m-18-18h36M449 302v32m-16-16h32',stroke=BLUE,width=4),
    ])


def _lost_buttons() -> str:
    # A divided sorting tray, with loose buttons becoming a small repair pack.
    parts = [
        _rect(88,323,282,245,TEAL,5),
        _rect(102,337,253,216,PAPER),
        _line(226,337,226,553,TEAL,8),
        _line(102,445,355,445,TEAL,8),
        _button(163,391,36,CORAL), _button(289,391,32,BLUE),
        _button(147,497,27,YELLOW), _button(196,518,21,YELLOW),
        _button(275,487,22,TEAL), _button(316,524,23,TEAL),
        _path('M383 436h128v213H383Z',CORAL),
        _rect(383,436,128,34,YELLOW),
        _rect(399,490,97,104,PAPER),
        _button(430,523,23,BLUE), _button(463,565,20,BLUE),
        _line(403,619,488,619,INK,3),
        _path('M404 344h69v51m-12-15 12 15 12-15',stroke=INK,width=4),
        _button(148,630,29,CORAL),
        _path('M222 630l59-22q28-11 36 11q7 21-16 32l-49 19q-14 5-18-7q-4-11 8-16l40-15',
              stroke=BLUE,width=5),
    ]
    return _group(parts)


def _label_library() -> str:
    # Two lending shelves, with clear hanging labels and a return in progress.
    parts = [
        _rect(89,331,19,317,TEAL), _rect(489,331,19,317,TEAL),
        _rect(90,464,418,16,TEAL), _rect(90,633,418,16,TEAL),
        _rect(123,350,44,114,CORAL), _rect(174,333,31,131,BLUE),
        _rect(212,372,52,92,YELLOW),
        _path('M295 464l-35-118 37-11 35 118Z',TEAL),
        _rect(345,374,40,90,BLUE), _rect(392,348,47,116,CORAL),
        _rect(119,570,164,25,BLUE), _rect(130,603,153,29,CORAL),
        _rect(312,524,37,109,YELLOW), _rect(356,544,41,89,BLUE),
        _rect(405,531,54,102,CORAL),
        _rect(143,449,114,54,PAPER,extra=f'stroke="{INK}" stroke-width="2"'),
        _line(159,470,241,470,TEAL,4), _line(159,485,211,485,TEAL,3),
        _rect(335,620,126,48,PAPER,extra=f'stroke="{INK}" stroke-width="2"'),
        _line(352,639,443,639,TEAL,4), _line(352,654,415,654,TEAL,3),
        _path('M344 300h103v28m-11-13 11 13 11-13',stroke=INK,width=4),
    ]
    for x,y,w in ((131,371,28),(182,355,15),(221,391,33),(351,390,28),(401,369,28),(319,544,22)):
        parts.append(_line(x,y,x+w,y,PAPER,3))
    return _group(parts)


def _donation_intake() -> str:
    # A trolley carrying household goods next to a station checklist.
    parts = [
        _path('M101 381h30l50 225h282',stroke=TEAL,width=14),
        _circle(206,645,25,INK), _circle(420,645,25,INK),
        _circle(206,645,9,PAPER), _circle(420,645,9,PAPER),
        _path('M171 484h297l-20 109H192Z',CORAL),
        _path('M186 499h264',stroke=PAPER,width=3),
        _rect(207,390,90,94,BLUE),
        _path('M296 408h23q29 0 23 34q-4 28-46 22',stroke=BLUE,width=11),
        _ellipse(252,390,45,11,PAPER,f'stroke="{BLUE}" stroke-width="3"'),
        _rect(340,391,93,34,YELLOW), _rect(331,428,109,26,TEAL),
        _rect(342,457,102,26,YELLOW),
        _line(350,441,432,441,PAPER,3),
        _rect(339,294,153,119,PAPER,extra=f'stroke="{INK}" stroke-width="3"'),
        _rect(376,285,79,23,INK,4),
        _check(356,337,TEAL,12), _line(382,331,474,331,TEAL,3),
        _check(356,367,TEAL,12), _line(382,361,456,361,TEAL,3),
        _rect(356,382,12,12,'none',extra=f'stroke="{TEAL}" stroke-width="2"'),
        _line(382,388,465,388,TEAL,3),
        _rect(251,521,116,46,PAPER),
        _path('M272 544h72m-13-10 13 10-13 10',stroke=TEAL,width=4),
    ]
    return _group(parts)


def _wayfinding_review() -> str:
    # A folded landmark map, with a checked route and a separate direction sign.
    return _group([
        _path('M84 363l136-34 140 35 136-35v291l-136 35-140-35-136 34Z',PAPER,INK,3),
        _path('M220 329v291M360 364v291',stroke=CORAL,width=4),
        _path('M102 536l112-53 75 33 106-60 79 17',stroke=YELLOW,width=24),
        _path('M111 568l95-41 76 34 128-69 63 23',stroke=TEAL,width=5,
              extra='stroke-dasharray="9 7"'),
        _path('M134 414h42v49h-42ZM286 401h45v57h-45ZM407 553h47v49h-47Z',BLUE),
        _rect(142,424,11,15,PAPER), _rect(303,412,11,15,PAPER),
        _path('M281 557q-31-40-31-57a31 31 0 1 1 62 0q0 18-31 57Z',CORAL),
        _circle(281,498,11,PAPER),
        _line(387,285,387,412,INK,7),
        _path('M344 294h118l26 26-26 26H344Z',TEAL),
        _path('M364 320h79m-12-11 12 11-12 11',stroke=PAPER,width=4),
        _circle(134,609,28,YELLOW), _check(117,614,TEAL,22),
    ])


def _pack_repair_kits() -> str:
    # A compartment drawer with tools ready to be packed in one kit envelope.
    parts = [
        _path('M90 375l29-38h328l29 38v252H90Z',TEAL),
        _rect(106,373,354,227,PAPER),
        _line(287,373,287,600,TEAL,8),
        _line(106,487,460,487,TEAL,8),
        _rect(235,612,90,15,YELLOW,3),
        _path('M138 405h80v16h-27v47h-20v-47h-33Z',BLUE),
        _line(233,393,253,458,INK,8),
        _path('M247 451l13-4 6 23-13 4Z',CORAL),
        _circle(342,429,34,CORAL), _circle(342,429,15,PAPER),
        _path('M369 448l34 12 15-24',stroke=CORAL,width=13),
        _spool(127,511,YELLOW),
        _path('M229 515l15 15-21 55M247 520l14 15-17 45',stroke=INK,width=4),
        _rect(323,510,134,147,CORAL), _rect(323,510,134,30,YELLOW),
        _rect(339,557,102,78,PAPER),
        _check(353,585,TEAL,14), _line(379,579,424,579,TEAL,3),
        _check(353,613,TEAL,14), _line(379,607,414,607,TEAL,3),
        _path('M197 307h153m-15-12 15 12-15 12',stroke=INK,width=4),
    ]
    return _group(parts)


def _garden_inventory() -> str:
    # Open tool cupboard with a trowel, hand fork, gloves and a stock sheet.
    return _group([
        _rect(91,309,319,345,TEAL), _rect(107,325,287,313,PAPER),
        _line(107,520,394,520,TEAL,10),
        _line(126,339,373,339,INK,4),
        _circle(154,341,6,CORAL), _circle(244,341,6,CORAL),
        _path('M145 359h18v61h-18Z',CORAL),
        _path('M136 417h36l13 39-31 45-31-45Z',BLUE),
        _line(154,433,154,481,PAPER,3),
        _path('M236 357h17v78h-17Z',YELLOW),
        _path('M226 461h37v-39M244 422v42M226 422v39M263 461v-39M244 461v32',stroke=TEAL,width=6),
        _path('M137 548h17v-11q0-9 9-9t9 9v9-14q0-9 9-9t9 9v13-8q0-9 9-9t9 9v31l14-8q15-6 17 5q0 9-18 24l-11 30h-59l-11-30Z',CORAL),
        _path('M151 605h59v17h-59Z',BLUE),
        _rect(258,550,80,65,YELLOW),
        _rect(276,574,45,11,PAPER),
        _rect(340,384,167,246,PAPER,extra=f'stroke="{INK}" stroke-width="3"'),
        _rect(381,374,85,24,INK,4),
        _line(360,423,486,423,TEAL,5),
        _check(360,463,TEAL,16), _line(393,457,485,457,TEAL,4),
        _check(360,507,TEAL,16), _line(393,501,467,501,TEAL,4),
        _rect(360,536,17,17,'none',extra=f'stroke="{TEAL}" stroke-width="3"'),
        _line(393,545,479,545,TEAL,4),
        _rect(360,580,17,17,'none',extra=f'stroke="{TEAL}" stroke-width="3"'),
        _line(393,589,459,589,TEAL,4),
    ])


_ARTWORK: dict[str, Callable[[], str]] = {
    'demo-v2-e-pantry-sorting': _pantry_sorting,
    'demo-v2-e-repair-practice': _repair_practice,
    'demo-v2-e-pantry-evening': _pantry_evening,
    'demo-v2-e-garden-repeat': _garden_repeat,
    'demo-v2-e-mending-repeat': _mending_repeat,
    'demo-v3-campus-e-cable-bag': _cable_bag,
    'demo-v3-campus-e-seed-envelopes': _seed_envelopes,
    'demo-v3-campus-e-tote-clinic': _tote_clinic,
    'demo-v3-campus-e-umbrella-tags': _umbrella_tags,
    'demo-v3-campus-e-quiet-recording': _quiet_recording,
    'demo-v3-campus-e-spare-chairs': _spare_chairs,
    'demo-v3-campus-e-cardboard-joinery': _cardboard_joinery,
    'demo-v3-campus-e-lost-buttons': _lost_buttons,
    'demo-v3-campus-e-bookmarks-offline': _bookmarks_offline,
    'demo-v3-campus-e-label-library': _label_library,
    'demo-v3-campus-e-sheet-clinic': _sheet_clinic,
    'demo-v3-campus-e-donation-intake': _donation_intake,
    'demo-v3-campus-e-zipper-pull': _zipper_pull,
    'demo-v3-campus-e-wayfinding-review': _wayfinding_review,
    'demo-v3-campus-e-pack-repair-kits': _pack_repair_kits,
    'demo-v3-campus-e-bag-knots': _bag_knots,
    'demo-v3-campus-e-patch-a-poncho': _patch_a_poncho,
    'demo-v3-campus-e-garden-inventory': _garden_inventory,
}

SUPPORTED_IDS = tuple(_ARTWORK)


def artwork(slug: str) -> str | None:
    """Return the scene for an exact event ID, or None when not owned here."""
    draw = _ARTWORK.get(slug)
    return draw() if draw else None
