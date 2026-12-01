"""Reproduce original SideQuest vector posters; no downloaded or traced artwork."""
from pathlib import Path
from html import escape
from datetime import datetime, timedelta, timezone
import json
import math
import subprocess
import textwrap

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'public/media/posters'
INK, PAPER = '#162720', '#FFFCF5'
POSTERS = [
 ('riso-01','Two-colour|beginnings','07 OCT','18:00','Paper Room','print'),
 ('run-01','The conversational|3K','12 OCT','18:00','Campus Motion','run'),
 ('pantry-01','Pantry|packing table','17 OCT','10:00','Neighbourhood Hands','pantry'),
 ('riso-02','A postcard|for nowhere','20 OCT','18:00','Paper Room','postcard'),
 ('language-01','Words around|the table','22 OCT','17:00','Table Stories','words'),
 ('repair-01','A stitch|worth keeping','27 OCT','18:00','Open Lab','repair'),
 ('badminton-01','Rally without|the score','29 OCT','18:30','Campus Motion','rally'),
 ('riso-03','Overprint|club','02 NOV','18:00','Paper Room','print'),
 ('interview-01','One story,|out loud','04 NOV','17:30','Career Commons','story'),
 ('photo-01','Light on|the ordinary','05 NOV','16:30','Paper Room','photo'),
 ('walk-01','A campus in|small stories','07 NOV','10:00','Table Stories','walk'),
 ('garden-01','Small plots,|shared care','10 NOV','17:00','Neighbourhood Hands','garden'),
 ('lunch-sketch','A page|before lunch','12 NOV','09:00','Paper Room','sketch'),
 ('riso-night','Riso after|hours','12 NOV','18:00','Paper Room','riso'),
 ('rooftop-film','Roof /|frame','13 NOV','19:00','Paper Room','film'),
 ('food-stories','A recipe,|a story','14 NOV','11:00','Table Stories','food'),
 ('pantry-shift','Pack a|little care','14 NOV','09:00','Neighbourhood Hands','pantry'),
 ('run-02','Sunday, at|talking pace','15 NOV','08:00','Campus Motion','run'),
 ('repair-02','Keep the|good shirt','16 NOV','18:00','Open Lab','repair'),
 ('improv','Yes, and|a little more','17 NOV','18:30','Paper Room','improv'),
 ('first-cv','A CV with a|starting point','18 NOV','17:00','Career Commons','story'),
 ('badminton-02','Rally, reset,|repeat','19 NOV','18:30','Campus Motion','rally'),
 ('photo-02','Five frames|from here','20 NOV','16:30','Paper Room','photo'),
 ('garden-02','Room for one|more leaf','21 NOV','09:00','Neighbourhood Hands','garden'),
 ('rain-walk','Streets in|small print','22 NOV','10:00','Table Stories','walk'),
 ('zine-draft','Fold a|tiny world','24 NOV','18:00','Paper Room','zine'),
]

def line(x1,y1,x2,y2,colour=INK,width=4,extra=''):
 return f'<path d="M{x1} {y1}L{x2} {y2}" fill="none" stroke="{colour}" stroke-width="{width}" {extra}/>'
def rect(x,y,w,h,c,rx=0,extra=''):
 return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{c}" {extra}/>'
def circle(x,y,r,c,extra=''):
 return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" {extra}/>'
def text(x,y,words,size=24,colour=INK,weight=600,extra=''):
 return f'<text x="{x}" y="{y}" fill="{colour}" font-size="{size}" font-weight="{weight}" {extra}>{escape(words)}</text>'

def artwork(kind,variant):
 coral, teal, blue, yellow = '#EB8C76', '#005B55', '#187C9D', '#F0C755'
 shapes=[]
 if kind in ['print','riso','postcard']:
  shapes += [rect(85,252,430,345,'#F0EBDB',extra='transform="rotate(-5 300 420)"'), circle(257,405,132,coral),rect(285,299,168,248,blue)]
  shapes += [f'<path d="M285 299 A132 132 0 0 1 389 405 A132 132 0 0 1 285 534Z" fill="#5C496C"/>']
  shapes += [line(92,625,447,625,teal,14),rect(444,564,31,92,teal,9),rect(405,548,109,32,teal,10),line(81,608,81,643,teal,5)]
  if kind=='postcard': shapes += [rect(384,276,63,73,PAPER,extra=f'stroke="{INK}" stroke-width="2" stroke-dasharray="5 4"'),text(395,322,'↗',40)]
  else:
   for x in range(121,237,18):shapes.append(line(x,557,x+20,577,blue,3))
  shapes += [text(93,285,'ONE LAYER',15,INK,600),text(336,539,'+ ANOTHER',15,PAPER,600)]
 elif kind=='film':
  shapes += [f'<path d="M150 455L501 279V635Z" fill="#F1D792"/>',circle(129,461,80,'#EB8C76'),circle(125,461,43,'#132F42'),rect(49,493,185,100,'#132F42'),line(160,593,192,650,PAPER,5),line(111,593,85,650,PAPER,5)]
  for n in range(5):
   a=n*math.pi*2/5;shapes.append(circle(round(126+53*math.cos(a)),round(461+53*math.sin(a)),14,'#132F42'))
  shapes += [rect(359,351,144,197,PAPER),rect(377,370,106,157,'#132F42'),circle(430,446,39,'#EB8C76'),line(345,573,527,573,PAPER,3)]
  for x,y,r in [(98,296,3),(297,330,4),(452,263,2),(540,351,3),(277,582,3)]:shapes.append(circle(x,y,r,PAPER))
 elif kind=='run':
  for i,c in enumerate([teal,coral,yellow]):
   shapes.append(f'<path d="M{-100+i*34} 630 C70 600 90 320 260 330 S430 620 690 450" fill="none" stroke="{c}" stroke-width="22"/>')
  shapes += [f'<path d="M176 372l83 30 71-12 34 52-13 20-172-29-42-34z" fill="{INK}"/>',line(156,445,258,462,INK,6),f'<path d="M375 481l76-41 21-64 62 10 10 27-93 137-41 13z" fill="{INK}"/>',text(56,294,'A LOOP, NOT A RACE',18)]
 elif kind=='rally':
  for x in range(120,500,31):shapes.append(line(x,321,x,552,'#8DB39C',2))
  for y in range(335,570,26):shapes.append(line(99,y,512,y,'#8DB39C',2))
  shapes += [f'<ellipse cx="242" cy="411" rx="84" ry="107" fill="none" stroke="{teal}" stroke-width="16" transform="rotate(30 242 411)"/>',line(186,493,105,626,teal,20),f'<path d="M381 384l-32-104 39 29 16-43 17 45 39-28-38 107Z" fill="{PAPER}" stroke="{INK}" stroke-width="4"/>',circle(401,394,26,coral)]
 elif kind=='pantry':
  shapes += [f'<path d="M120 382l179-65 181 65v234l-181 42-179-42Z" fill="{coral}"/>',f'<path d="M120 382l-45-71 181-58 43 64Z" fill="#F0C755"/>',f'<path d="M299 317l42-64 192 59-53 70Z" fill="#F0C755"/>',line(299,396,299,656,INK,3)]
  for x,y,c in [(164,336,teal),(270,329,blue),(376,331,teal)]:
   shapes += [rect(x,y,62,117,c,4),rect(x+5,y+31,52,40,PAPER),line(x+12,y+45,x+48,y+45,INK,3)]
  shapes += [text(161,535,'A FEW SMALL',19),text(161,563,'THINGS, TOGETHER.',19),line(115,684,482,684,INK,3)]
 elif kind=='garden':
  for x,y,s,c in [(170,542,1,teal),(310,520,1.18,teal),(439,566,.85,blue)]:
   shapes += [f'<path d="M{x-57} {y}h114l-18 116h-78Z" fill="{coral}"/>',line(x,y,x,y-182,c,7),f'<path d="M{x} {y-61}q-102-14-96-97q95 3 96 97 M{x} {y-107}q95-14 88-90q-89 3-88 90" fill="{c}"/>']
  shapes += [text(71,299,'A LITTLE ROOM TO GROW',19),line(74,680,531,680,INK,3)]
 elif kind=='repair':
  shapes += [f'<path d="M215 307l-84 37-59 116 75 43 35-66v215h243V437l35 66 73-43-59-116-81-37q-48 86-97 0Z" fill="{teal}"/>',rect(277,457,123,106,coral,extra='transform="rotate(-6 338 510)"')]
  shapes += [rect(287,467,103,86,'none',extra=f'stroke="{PAPER}" stroke-width="4" stroke-dasharray="7 7" transform="rotate(-6 338 510)"'),f'<path d="M344 466q-129-166 28-147t-42 93" fill="none" stroke="{coral}" stroke-width="5"/>',line(360,316,332,412,INK,4)]
 elif kind in ['words','food']:
  shapes += [f'<ellipse cx="300" cy="463" rx="230" ry="175" fill="{coral}"/>']
  for x,y in [(190,396),(391,517)]:
   shapes += [circle(x,y,78,PAPER),circle(x,y,55,'none',extra=f'stroke="{teal}" stroke-width="3"')]
  if kind=='food':
   shapes += [f'<path d="M151 382q37-47 75-1q-16 46-69 46Z" fill="{teal}"/>',circle(384,500,14,yellow),circle(414,529,15,blue),circle(370,541,13,teal),rect(308,289,129,121,PAPER,extra='transform="rotate(12 371 350)"'),text(324,335,'1. A memory',16),text(327,363,'2. A recipe',16),text(330,391,'3. A story',16)]
  else:
   shapes += [text(140,405,'hello',30,teal,700),text(346,526,'words',28,teal,700),f'<path d="M314 306h166v81h-100l-35 29v-29h-31Z" fill="{teal}"/>',text(334,357,'welcome',23,PAPER)]
  shapes += [line(63,365,63,476,INK,4),line(73,365,73,395,INK,4),line(53,365,53,395,INK,4),line(526,492,526,608,INK,4)]
 elif kind=='photo':
  shapes += [rect(78,290,444,332,blue),circle(416,359,52,yellow),f'<path d="M78 549l127-183 98 139 66-58 153 159v16H78Z" fill="{PAPER}"/>',f'<path d="M78 549l127-183 4 256H78Z" fill="{coral}"/>']
  for x,y,dx,dy in [(108,320,45,45),(492,320,-45,45),(108,592,45,-45),(492,592,-45,-45)]:shapes += [line(x,y,x+dx,y,INK,4),line(x,y,x,y+dy,INK,4)]
  shapes += [line(290,449,310,449,INK,3),line(300,439,300,459,INK,3),text(82,663,'LOOK A LITTLE CLOSER',18)]
 elif kind in ['walk','story','zine']:
  if kind=='walk':
   shapes += [f'<path d="M107 633V315h116v318m43 0V383h133v250m38 0V281h69v352" fill="none" stroke="{teal}" stroke-width="12"/>',f'<path d="M53 567q120-160 235-45t266-30" fill="none" stroke="{coral}" stroke-width="24"/>']
   for x,y in [(138,348),(138,400),(295,416),(350,416),(458,327)]:shapes.append(rect(x,y,23,31,yellow))
  else:
   shapes += [rect(108,296,344,351,coral,extra='transform="rotate(-8 280 470)"'),rect(146,313,336,352,PAPER,extra=f'stroke="{INK}" stroke-width="3" transform="rotate(5 312 490)"')]
   if kind=='zine':
    shapes += [line(314,318,314,661,teal,3),line(150,490,478,490,teal,3),circle(231,406,47,blue),f'<path d="M357 547l76 13-47 70Z" fill="{coral}"/>']
   else:
    shapes += [circle(217,392,36,teal),line(284,372,426,372,INK,7),line(284,400,393,400,INK,5)]
    for j,w in enumerate([242,194,223,178,230]):shapes.append(line(193,476+j*26,193+w,476+j*26,teal,5))
 elif kind in ['sketch','improv']:
  if kind=='sketch':
   shapes += [rect(109,286,368,358,PAPER,extra=f'stroke="{INK}" stroke-width="4" transform="rotate(-5 295 465)"')]
   for x in range(140,440,29):shapes.append(circle(x,294,5,INK))
   shapes += [f'<path d="M159 511q-23-172 135-129t-48 169q-104-70 77-102t95 139" fill="none" stroke="{blue}" stroke-width="6"/>',f'<path d="M426 333l26 14-119 242-31 18 5-37Z" fill="{coral}" stroke="{INK}" stroke-width="3"/>']
  else:
   shapes += [f'<path d="M94 296h240v202H190l-49 43v-43H94Z" fill="{teal}"/>',f'<path d="M273 447h233v181h-43v37l-52-37H273Z" fill="{coral}"/>',text(125,414,'YES,',68,PAPER,800),text(302,559,'AND',58,INK,800)]
 return ''.join(shapes)

def make(row,index):
 name,title,date,time,host,kind=row
 night=kind=='film'
 bg='#132F42' if night else (['#F3E6CA','#DAEBE2','#F4EAD7'][index%3])
 fg=PAPER if night else INK
 parts=[f'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800" role="img" aria-labelledby="title desc"><title id="title">{escape(title.replace("|"," "))}</title><desc id="desc">Original fictional student event poster by SideQuest. {escape(host)}. {date} 2026, {time} Singapore time.</desc>',rect(0,0,600,800,bg),'<g font-family="Arial, Helvetica, sans-serif">']
 parts += [text(42,47,host,21,fg,600),text(558,47,'2026',17,fg,600,'text-anchor="end"'),line(42,66,558,66,fg,2)]
 for i,t in enumerate(title.split('|')):parts.append(text(39,139+i*65,t,53 if len(t)<17 else 43,fg,800,'letter-spacing="-1.7"'))
 parts.append(artwork(kind,index))
 parts += [line(42,718,558,718,fg,2),text(42,754,date,25,fg,800),text(558,754,f'{time} SGT',22,fg,600,'text-anchor="end"'),text(42,783,'Student-run • Fictional demo event',13,fg,400),'</g></svg>']
 return ''.join(parts)

def title_layout(title):
 # Three short lines retain readable type for longer, session-specific event names.
 for size in (53, 47, 43, 39, 36):
  width = int(505 / (size * .54))
  lines = textwrap.wrap(title, width=width, break_long_words=False, break_on_hyphens=False)
  if len(lines) <= 3:
   return size, lines
 raise ValueError(f'Event title needs a deliberate line break: {title}')

def make_event(event, index, art):
 local = datetime.fromisoformat(event['startAt'].replace('Z', '+00:00')).astimezone(timezone(timedelta(hours=8)))
 date, time = local.strftime('%d %b').upper(), local.strftime('%H:%M')
 bg = ['#F3E6CA', '#DAEBE2', '#F4EAD7'][index % 3]
 title = event['title']
 size, lines = title_layout(title)
 baseline = 139 if len(lines) <= 2 else 120
 leading = 65 if len(lines) <= 2 else 48
 description = f"Original SideQuest illustration for {title}. {event['summary']} {event['host']}. {date} {local.year}, {time} Singapore time. Fictional student event."
 provenance = json.dumps({'creator': 'SideQuest', 'source': 'Original vector artwork; src/seed/media/create-posters.py and artwork_*.py', 'eventId': event['id']}, ensure_ascii=False)
 parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800" role="img" aria-labelledby="title desc"><title id="title">{escape(title)}</title><desc id="desc">{escape(description)}</desc><metadata>{escape(provenance)}</metadata>', rect(0,0,600,800,bg), '<g font-family="Arial, Helvetica, sans-serif">']
 parts += [text(42,47,event['host'],21),text(558,47,str(local.year),17,INK,600,'text-anchor="end"'),line(42,66,558,66,INK,2)]
 for i,words in enumerate(lines):
  parts.append(text(39,baseline+i*leading,words,size,INK,800,'letter-spacing="-1.2" data-poster-title="true"'))
 parts.append(f'<g data-event-artwork="{escape(event["id"])}">{art}</g>')
 parts += [line(42,718,558,718,INK,2),text(42,754,date,25,INK,800),text(558,754,f'{time} SGT',22,INK,600,'text-anchor="end"'),text(42,783,'Student-run • Fictional demo event',13,INK,400),'</g></svg>']
 return ''.join(parts)

if __name__=='__main__':
 from artwork_arts_culture import artwork as arts_culture
 from artwork_sports_career import artwork as sports_career
 from artwork_skills_service import artwork as skills_service
 events = json.loads(subprocess.check_output(['bun', str(ROOT / 'src/seed/media/export-posters.ts')], cwd=ROOT, text=True))
 original = {'e-' + row[0]: (index, row) for index, row in enumerate(POSTERS)}
 generated = []
 manifest = {}
 for index,event in enumerate(events):
  if event['id'] in original:
   original_index, row = original[event['id']]
   poster = make(row, original_index)
  else:
   art = arts_culture(event['id']) or sports_career(event['id']) or skills_service(event['id'])
   if not art:
    raise ValueError(f'No original illustration has been authored for {event["id"]}: {event["title"]}')
   poster = make_event(event,index,art)
  generated.append((ROOT / 'public' / event['poster'].lstrip('/'),poster))
  manifest[event['id']] = {'path': event['poster'], 'title': event['title'], 'startAt': event['startAt'], 'alt': f"Illustrated poster for {event['title']}. {event['summary']}"}
 # Validate complete coverage before writing any assets.
 if len({path for path,_ in generated}) != len(events):
  raise ValueError('Every event must have its own poster file.')
 OUT.mkdir(parents=True,exist_ok=True)
 for path,poster in generated:path.write_text(poster)
 (ROOT / 'src/seed/poster-manifest.ts').write_text('// Generated by src/seed/media/create-posters.py from the current event fixture.\nexport const posterManifest: Record<string, { path: string; title: string; startAt: string; alt: string }> = ' + json.dumps(manifest,ensure_ascii=False,indent=2) + '\n')
 print(f'Wrote {len(events)} event-specific posters to {OUT}; preserved {len(original)} original designs.')
