from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from PIL import Image
import textwrap, io
root=Path(__file__).resolve().parent
assets=root/'assets'
pdfmetrics.registerFont(TTFont('Editorial',str(assets/'CormorantGaramond-Medium.ttf')))
pdfmetrics.registerFont(TTFont('Outfit',str(assets/'Outfit-Regular.ttf')))
c=canvas.Canvas(str(assets/'threestar-services.pdf'),pagesize=(595,842))
c.setTitle('Threestar Events - Event services & photo experiences')
cream='#F1E6D4';gold='#D9BC87';plum='#211625';muted='#CFC0CA'
def text(x,y,t,size=11,font='Outfit',color=cream):
 c.setFillColor(HexColor(color));c.setFont(font,size);c.drawString(x,y,t)
def lines(x,y,t,width=68,size=11):
 for line in textwrap.wrap(t,width): text(x,y,line,size);y-=17
 return y

def reader(im):
 im.thumbnail((1600,1600));data=io.BytesIO();im.save(data,format='JPEG',quality=88,optimize=True);data.seek(0);return ImageReader(data)
def image(name,x,y,w,h):
 im=Image.open(assets/name).convert('RGB');iw,ih=im.size;r=max(w/iw,h/ih);cw,ch=w/r,h/r
 im=im.crop(((iw-cw)/2,(ih-ch)/2,(iw+cw)/2,(ih+ch)/2));c.drawImage(reader(im),x,y,w,h)
def base(page):
 c.setFillColor(HexColor(plum));c.rect(0,0,595,842,fill=1,stroke=0)
 text(36,801,'3STAR EVENTS GROUP',14,'Outfit',gold)
 c.setStrokeColor(HexColor('#594452'));c.line(36,67,559,67)
 text(36,45,'hello@inmomentservices.com',10)
 c.linkURL('mailto:hello@inmomentservices.com',(36,35,205,55),relative=0)
 text(36,28,'threestar.inmomentservices.com',9,color=muted)
 c.linkURL('https://threestar.inmomentservices.com',(36,20,225,35),relative=0)
 text(534,38,f'0{page}',10,color=gold)
base(1)
text(36,744,'Elegant settings.',39,'Editorial');text(36,700,'Personal celebrations.',39,'Editorial',gold)
image('hero.webp',36,360,523,310)
text(36,329,'EVENT DECOR & FLORAL STYLING',9,color=gold)
lines(36,300,'Floral arches, draped stages, table styling and balloon decor for weddings, birthdays and family celebrations.',76,12)
for x,y,title,copy in [(36,230,'Stages & florals','Coordinated backdrops, arches and floral arrangements.'),(310,230,'Tables & centrepieces','Linens, florals and decorative details for your room.'),(36,151,'Family celebrations','Decor for birthdays, baby showers and Communions.'),(310,151,'Your colours. Your occasion.','Tell us your date, venue and services for a proposal.')]:
 text(x,y,title,21,'Editorial',gold);lines(x,y-23,copy,36,10)
c.showPage();base(2)
text(36,744,'Photos they will keep.',37,'Editorial')
text(36,715,'PHOTO EXPERIENCES BY INMOMENT',9,color=gold)
# Keep the actual full booth photograph in proportion.
im=Image.open(assets/'booth-studio.webp').convert('RGB');w=205;h=w*im.height/im.width
c.drawImage(reader(im),36,378,w,h)
text(270,667,'Custom photobooths',24,'Editorial',gold)
lines(270,641,'An attendant-operated DSLR booth with ring light and touchscreen.',39)
lines(270,577,'Custom frames, coordinated backgrounds, classic portraits and AI photo options.',39)
lines(270,511,'Digital sharing, optional printing and personalised keepsakes, agreed in your proposal.',39)
image('live-every-perspective.webp',36,215,160,107)
image('live-one-wall.webp',217,215,160,107)
image('magnet-lineup.webp',398,215,161,107)
for x,title,copy in [(36,'Guest photos','One QR link for guest photos and a gallery to share.'),(217,'Live photo walls','Bring phone and booth portraits together on a display.'),(398,'Prints & keepsakes','Photo prints, custom fridge magnets and digital albums.')]:
 text(x,191,title,20,'Editorial',gold);lines(x,170,copy,24,10)
text(36,93,'Operating hours, quantities and optional extras are confirmed in your proposal.',9,color=muted)
c.save()
