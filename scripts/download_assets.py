from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
import json
import httpx
from PIL import Image

assets = {
'yazd':('https://images.squarespace-cdn.com/content/v1/573ed2458259b5f9e4526bd7/1588963384158-840L9O1GQSI1ZIR7P89D/View%2Bof%2BYazd%2BRooftop%2BKohan%2BHotel%2BYazd?format=1600w','https://www.arwtravels.com/blog/yazd-2-day-itinerary-the-city-of-zoroastrianism'),
'isfahan':('https://dynamic-media-cdn.tripadvisor.com/media/photo-o/0a/e3/57/e4/panorama-dalla-terrazza.jpg?h=1200&s=1&w=2000','https://www.tripadvisor.com.au/Tourism-g295423-Isfahan_Isfahan_Province-Vacations.html'),
'shiraz':('https://ychef.files.bbci.co.uk/1280x720/p03dbd75.jpg','https://www.bbc.com/travel/article/20151231-the-worlds-most-beautiful-places-of-worship'),
'qeshm':('https://images.squarespace-cdn.com/content/v1/5da7723393f0e02572856957/1581856811608-3NFHVT6AIMUTL8CTSWX5/Qeshm%2BIsland%2BSunset%2Bby%2BAlex%2BKovacheva%2C%2BNomad%2BPhotos?format=1600w','https://www.nomad-photos.com/blog-fr/qeshm-ormuz-guide-des-voyages-iran'),
'forest':('https://www.tasteiran.net/Files/gilan-hiking-forest-c73a92.jpg','https://www.tasteiran.net/experiences/2050/hiking-tour-gilan'),
'desert':('https://i0.wp.com/theotheriran.com/wp-content/uploads/2017/11/kerman-iran-lut-desert-shahdad-kaluts-17-photo-credit-yeowatzup-wikimedia-org-e1509818399840.jpg?ssl=1','https://theotheriran.com/2017/11/04/irans-kerman-province-beautiful-yardang-landscape-near-shahdad-photos/'),
'sea':('https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Beach_Kish_Island_Iran.jpg/1280px-Beach_Kish_Island_Iran.jpg','https://commons.wikimedia.org/wiki/File:Beach_Kish_Island_Iran.jpg'),
'road':('https://behdasht.news/images/upfiles/20230110/10030.jpg','https://behdasht.news/news/231628/'),
'waterfall':('https://i.natgeofe.com/n/1abc26ff-6285-45da-bfdb-032e1ee92fa6/TA0025_180805_1502.jpg?w=1600','https://www.nationalgeographic.com/travel/article/one-of-the-most-scenic-railways-in-the-world-spans-iran'),
'hormuz':('https://media.arabicradio.net/original/2022/06/29/637921077523615074.jpg','https://arabicradio.net/news/132528'),
'kashan':('https://images.unsplash.com/photo-1704447840344-c4269cdc0233?auto=format&fit=crop&w=1600&q=85','https://unsplash.com/photos/a-building-with-a-pool-in-front-of-it-qOdIIQPWJ6I'),
'tabriz':('https://upload.wikimedia.org/wikipedia/commons/c/c4/Mosque_kabood2.jpg','https://commons.wikimedia.org/wiki/File:Mosque_kabood2.jpg'),
}
out=Path('frontend/public/images');out.mkdir(exist_ok=True,parents=True)
def download(item):
 name,(url,source)=item
 try:
  r=httpx.get(url,follow_redirects=True,timeout=25,headers={'User-Agent':'Mozilla/5.0'})
  r.raise_for_status()
  img=Image.open(BytesIO(r.content)).convert('RGB');img.thumbnail((1800,1400))
  img.save(out/f'{name}.webp','WEBP',quality=85)
  print(name,img.size,flush=True)
  return dict(file=f'{name}.webp',source=source,original=url,license='Verify commercial reuse rights before public launch; preview reference photo. Original owner retains copyright.')
 except Exception as e: print(name,str(e)[:130],flush=True)
with ThreadPoolExecutor(max_workers=6) as pool: results=list(pool.map(download,assets.items()))
Path('frontend/public/images/sources.json').write_text(json.dumps([r for r in results if r],ensure_ascii=False,indent=2))
