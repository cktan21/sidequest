"""Reproduce SideQuest's original, individually drawn organiser group avatars.

Run with Python 3.9+: python3 src/seed/media/create-host-avatars.py
No external images, traced artwork, fonts or runtime dependencies are used.
The artwork is composed inside the circular profile crop of a 256 px square.
"""

from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'public/media/hosts'
INK, PAPER = '#162720', '#FFFCF5'
TEAL, CORAL, BLUE, YELLOW = '#005B55', '#EB8C76', '#187C9D', '#F0C755'
CREAM, SAGE, WARM = '#F3E6CA', '#DAEBE2', '#F4EAD7'


def path(d, fill=INK, stroke='none', width=0, extra=''):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" {extra}/>'


def line(x1, y1, x2, y2, colour=INK, width=5, extra=''):
    return path(f'M{x1} {y1}L{x2} {y2}', 'none', colour, width, extra)


def rect(x, y, w, h, colour, rx=0, extra=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{colour}" {extra}/>'


def circle(x, y, r, colour, extra=''):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{colour}" {extra}/>'


def ellipse(x, y, rx, ry, colour, extra=''):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{colour}" {extra}/>'


def paper_room():
    return ''.join([
        path('M58 81L170 65L185 163L73 182Z', TEAL),
        path('M76 62L187 73L178 175L67 164Z', PAPER),
        circle(117, 115, 38, CORAL), rect(123, 85, 40, 67, BLUE),
        path('M123 85A38 38 0 0 1 155 115A38 38 0 0 1 123 152Z', TEAL),
        rect(83, 177, 90, 20, TEAL, 4),
        path('M96 197V206H160V197M128 206V223', 'none', INK, 6),
        line(86, 76, 86, 88, INK, 2), line(80, 82, 92, 82, INK, 2),
    ])


def campus_motion():
    return ''.join([
        path('M55 149C30 88 83 39 134 51S217 106 197 153', 'none', TEAL, 7),
        path('M186 145L197 158L211 145', 'none', TEAL, 7),
        path('M63 113L87 79L108 100L112 121L148 137L141 159L90 141Z', CORAL),
        path('M70 122L94 142L143 153', 'none', PAPER, 6),
        path('M91 106L109 117M85 115L104 127', 'none', INK, 4),
        path('M110 180L129 146L151 161L161 173L194 176L199 194L146 199Z', BLUE),
        path('M116 186L148 198L196 194', 'none', PAPER, 6),
        path('M133 168L155 179M128 177L149 187', 'none', INK, 4),
    ])


def neighbourhood_hands():
    return ''.join([
        path('M128 154V80', 'none', TEAL, 8),
        path('M128 114Q83 114 82 72Q127 71 128 114M128 98Q172 104 180 60Q138 54 128 98Z', TEAL),
        ellipse(128, 158, 26, 13, YELLOW),
        path('M49 141L70 128L96 153L120 155Q136 159 129 172Q125 180 106 176L94 172L115 192L100 211L66 178Z', CORAL),
        path('M207 141L186 128L160 153L136 155Q120 159 127 172Q131 180 150 176L162 172L141 192L156 211L190 178Z', CORAL),
        path('M49 143L67 132L92 183L75 195Z', TEAL),
        path('M207 143L189 132L164 183L181 195Z', BLUE),
        path('M95 155L115 167M161 155L141 167', 'none', INK, 3),
    ])


def table_stories():
    return ''.join([
        ellipse(128, 151, 79, 50, TEAL),
        path('M73 53H185V104H151L137 121V104H73Z', CORAL),
        circle(98, 78, 6, PAPER), circle(128, 78, 6, PAPER), circle(158, 78, 6, PAPER),
        circle(95, 143, 25, PAPER), circle(95, 143, 15, BLUE),
        path('M73 137H61V151H73', 'none', PAPER, 6),
        circle(162, 163, 25, PAPER), circle(162, 163, 15, YELLOW),
        path('M183 157H196V170H183', 'none', PAPER, 6),
        path('M112 186Q130 195 147 187', 'none', CORAL, 4),
    ])


def open_lab():
    return ''.join([
        path('M100 101Q115 53 165 67Q198 78 174 132', 'none', CORAL, 6),
        rect(69, 100, 48, 67, BLUE),
        path('M71 109L115 118M71 124L115 133M71 139L115 148M71 153L115 162', 'none', PAPER, 5),
        rect(60, 88, 66, 18, CORAL, 3), rect(60, 163, 66, 18, CORAL, 3),
        rect(131, 126, 69, 67, TEAL, extra='transform="rotate(7 165 160)"'),
        rect(141, 136, 49, 47, 'none', extra=f'stroke="{PAPER}" stroke-width="4" stroke-dasharray="8 6" transform="rotate(7 165 160)"'),
        line(185, 67, 161, 132, INK, 5), line(183, 72, 178, 85, PAPER, 2),
    ])


def career_commons():
    return ''.join([
        path('M60 65H162V135H114L95 152V135H60Z', CORAL),
        path('M111 114H199V184H171V202L151 184H111Z', TEAL),
        line(77, 86, 143, 86, INK, 5), line(77, 104, 124, 104, INK, 5),
        line(126, 135, 183, 135, PAPER, 5), line(126, 152, 167, 152, PAPER, 5),
        path('M70 180L150 100L166 116L86 196L62 204Z', YELLOW),
        path('M70 180L86 196L62 204Z', INK),
        line(83, 180, 151, 112, PAPER, 4),
    ])


def offcut_studio():
    return ''.join([
        circle(94, 96, 36, BLUE),
        path('M120 55L190 75L172 132Z', CORAL),
        path('M133 138H195V166A31 31 0 0 1 133 166Z', TEAL),
        path('M98 148L168 102L137 157Z', PAPER, INK, 4),
        path('M115 161L197 144L141 180Z', PAPER, INK, 4),
        line(94, 166, 128, 152, INK, 7), line(112, 186, 131, 161, INK, 7),
        circle(83, 170, 16, 'none', extra=f'stroke="{INK}" stroke-width="7"'),
        circle(110, 193, 16, 'none', extra=f'stroke="{INK}" stroke-width="7"'),
        circle(130, 156, 5, CORAL),
        path('M64 128L77 122L90 142L76 150Z', YELLOW),
    ])


def half_court_club():
    return ''.join([
        path('M53 136L109 63L203 131L145 201Z', TEAL),
        path('M66 134L111 77L189 133L143 188Z', 'none', PAPER, 4),
        line(88, 106, 167, 162, PAPER, 4),
        ellipse(129, 135, 21, 28, 'none', extra=f'stroke="{PAPER}" stroke-width="4" transform="rotate(36 129 135)"'),
        circle(183, 86, 29, YELLOW),
        path('M157 73Q181 97 209 98M172 60Q180 85 194 112', 'none', INK, 4),
        path('M190 58Q162 78 163 104', 'none', INK, 4),
    ])


def mutual_shelf():
    return ''.join([
        rect(57, 177, 148, 14, TEAL),
        line(81, 191, 81, 204, INK, 6), line(180, 191, 180, 204, INK, 6),
        rect(65, 100, 24, 77, BLUE), rect(92, 78, 24, 99, CORAL),
        line(73, 110, 81, 110, PAPER, 4), line(100, 91, 108, 91, INK, 4),
        line(100, 159, 108, 159, INK, 4),
        path('M124 153H153V169Q153 178 139 178Q124 178 124 169Z', PAPER),
        path('M152 156Q169 154 166 165Q163 172 153 169', 'none', PAPER, 5),
        path('M165 174L156 140H199L190 174Z', CORAL),
        path('M177 139V80', 'none', TEAL, 5),
        path('M177 120Q144 120 144 92Q174 91 177 120M177 104Q205 103 204 75Q177 76 177 104Z', TEAL),
    ])


def field_table_society():
    return ''.join([
        path('M61 88L104 67L148 86L189 69V170L149 191L106 174L64 195Z', PAPER, INK, 3),
        path('M104 67L148 86L149 191L106 174Z', YELLOW),
        line(104, 67, 106, 174, INK, 2), line(148, 86, 149, 191, INK, 2),
        path('M79 156L105 126L133 143L163 111', 'none', CORAL, 8),
        circle(79, 156, 7, TEAL),
        path('M150 98A17 17 0 0 1 184 98Q184 110 167 127Q150 110 150 98Z', TEAL),
        circle(167, 98, 6, PAPER),
        path('M155 165H192V193Q192 205 174 205Q155 205 155 193Z', BLUE),
        path('M192 171H201Q213 181 201 190H192', 'none', BLUE, 6),
        ellipse(174, 165, 18, 6, PAPER),
    ])


def workbench_exchange():
    return ''.join([
        path('M111 56H153V100H139V125H153V179H111V152H124V128H111Z', TEAL),
        path('M57 111H106V125H129V111H198V153H155V139H130V153H57Z', CORAL),
        path('M111 111H130V126H111Z', YELLOW),
        path('M112 61V94M61 142H93M158 142H188', 'none', INK, 3),
        '<g transform="rotate(-12 128 190)">',
        rect(70, 179, 132, 22, YELLOW),
        path('M82 179V191M99 179V187M116 179V191M133 179V187M150 179V191M167 179V187M184 179V191', 'none', INK, 3),
        '</g>',
    ])


def peer_route():
    return ''.join([
        path('M61 75L122 65L134 161L73 171Z', PAPER),
        path('M140 83L198 94L185 189L127 178Z', PAPER),
        path('M74 92L109 86L118 150L83 156Z', BLUE),
        path('M152 99L184 105L175 173L142 167Z', CORAL),
        path('M88 133L96 117L108 126', 'none', PAPER, 5),
        circle(93, 104, 5, PAPER),
        path('M150 145L159 127L170 139', 'none', PAPER, 5),
        circle(166, 114, 5, PAPER),
        path('M76 169V186H127V156H145V186H170V170L200 195L170 216V203H61V169Z', TEAL),
        line(88, 194, 119, 194, YELLOW, 4),
    ])


# The full seed IDs are also the public filenames; no slug or initial fallback.
HOSTS = (
    ('o-paper', 'Paper Room', 'Overlapping print shapes and a hand roller.', CREAM, paper_room),
    ('o-motion', 'Campus Motion', 'Two friendly running shoes on an open route.', SAGE, campus_motion),
    ('o-hands', 'Neighbourhood Hands', 'Two supporting hands holding a growing sprout.', WARM, neighbourhood_hands),
    ('o-table', 'Table Stories', 'A shared table, two cups and a conversation bubble.', CREAM, table_stories),
    ('o-lab', 'Open Lab', 'A thread spool, needle and visibly stitched patch.', SAGE, open_lab),
    ('o-career', 'Career Commons', 'Conversation cards and a pencil for peer practice.', WARM, career_commons),
    ('demo-v3-campus-o-offcut', 'Offcut Studio', 'Paper offcuts and a pair of scissors.', CREAM, offcut_studio),
    ('demo-v3-campus-o-half-court', 'Half Court Club', 'Court lines and a ball in motion.', SAGE, half_court_club),
    ('demo-v3-campus-o-mutual-shelf', 'Mutual Shelf', 'Books, a cup and a growing plant on a shared shelf.', WARM, mutual_shelf),
    ('demo-v3-campus-o-field-table', 'Field Table Society', 'A folded landmark map, location marker and familiar cup.', SAGE, field_table_society),
    ('demo-v3-campus-o-workbench', 'Workbench Exchange', 'An interlocking joint and a marked measuring ruler.', CREAM, workbench_exchange),
    ('demo-v3-campus-o-peer-route', 'Peer Route', 'Two route cards joining one shared forward arrow.', SAGE, peer_route),
)

SUPPORTED_IDS = tuple(row[0] for row in HOSTS)


def make(row):
    organiser_id, name, description, background, draw = row
    return ''.join([
        '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" role="img" aria-labelledby="title desc">',
        f'<title id="title">{escape(name)} group avatar</title>',
        f'<desc id="desc">{escape(description)} Original illustration for the fictional SideQuest organiser {escape(name)}.</desc>',
        '<metadata>Creator: SideQuest. Original individually authored geometric vector artwork. No external artwork, tracing, photographs or fonts. Source: src/seed/media/create-host-avatars.py.</metadata>',
        rect(0, 0, 256, 256, background),
        f'<g id="artwork" data-organiser-id="{escape(organiser_id)}">', draw(), '</g></svg>\n',
    ])


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for host in HOSTS:
        (OUT / f'{host[0]}.svg').write_text(make(host), encoding='utf-8')
    print(f'Wrote {len(HOSTS)} original organiser avatars to {OUT}')
