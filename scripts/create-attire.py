"""Create original, transparent, high-resolution formal-wear illustrations."""
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path

target = Path(__file__).resolve().parents[1] / 'public' / 'attire'
target.mkdir(parents=True, exist_ok=True)
S = 2
def make(name, dark=True, tie=False, women=False):
    image = Image.new('RGBA', (900*S, 600*S))
    d = ImageDraw.Draw(image)
    def polygon(points, fill):
        d.polygon([(int(x*S), int(y*S)) for x,y in points], fill=fill)
    def line(points, fill, width=2):
        d.line([(int(x*S),int(y*S)) for x,y in points],fill=fill,width=width*S)
    base = '#24282e' if dark else '#eeede7'
    edge = '#383d44' if dark else '#d6d6d0'
    # Open neckline preserves the face and neck of the user's original portrait.
    shoulder = 110 if women else 75
    polygon([(0,600),(28,260),(shoulder,185),(295,90),(355,40),(380,100),(450,190),(520,100),(545,40),(605,90),(900-shoulder,185),(872,260),(900,600)],base)
    polygon([(355,40),(380,100),(450,190),(520,100),(545,40),(570,140),(510,600),(390,600),(330,140)],'#fafaf5')
    polygon([(355,40),(380,100),(450,190),(405,237),(337,117)],'#e0e2df')
    polygon([(545,40),(520,100),(450,190),(495,237),(563,117)],'#f5f5ef')
    if dark:
        polygon([(355,40),(295,90),(280,210),(335,230),(310,280),(450,505),(383,235)],edge)
        polygon([(545,40),(605,90),(620,210),(565,230),(590,280),(450,505),(517,235)],'#30353c')
        line([(355,40),(383,235),(450,505)],'#51545a')
        line([(545,40),(517,235),(450,505)],'#474c53')
        line([(450,505),(450,600)],'#171b20')
        line([(625,320),(728,307)],'#171b20',5)
    else:
        line([(450,200),(450,600)],edge,3)
        line([(460,200),(460,600)],'#fffef9',2)
        for y in range(260,580,70):
            d.ellipse((445*S,y*S,453*S,(y+8)*S),fill='#bfc2ba')
        if name=='barong':
            for x in [360,375,390,510,525,540]:
                line([(x,250),(x,580)],'#d8d8cd',1)
            for y in range(260,580,25):
                for x in [375,525]:
                    polygon([(x,y),(x+5,y+7),(x,y+14),(x-5,y+7)],'#d6d8cc')
    if tie:
        polygon([(430,176),(470,176),(480,207),(450,235),(420,207)],'#364657')
        polygon([(450,230),(470,246),(488,465),(450,510),(412,465),(430,246)],'#2f4053')
        line([(444,248),(436,455)],'#465a70',3)
    line([(130,235),(150,600)],edge,2)
    line([(770,235),(750,600)],edge,2)
    if women:
        line([(290,335),(335,500),(305,600)],edge,2)
        line([(610,335),(565,500),(595,600)],edge,2)
    image.save(target / f'{name}.png', optimize=True)

make('suit', tie=True)
make('barong', dark=False)
make('blazer', women=True)
make('shirt', dark=False, women=True)
