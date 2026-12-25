"""Which line the scripts work on: LINE=geneva (default) or LINE=toulouse."""
import os,numpy as np,pyarrow.parquet as pq
from pyproj import Transformer
LINE=os.environ.get('LINE','geneva'); HERE=os.path.dirname(os.path.abspath(__file__))
P={'geneva':dict(epsg=2056,e0=2516000,n0=1146000,far=(2468000,2600000,1062000,1186000)),
   'toulouse':dict(epsg=2154,e0=568000,n0=6279000,far=(500000,632000,6168000,6292000))}[LINE]
STOPS={'geneva':[('Genève',6.1426,46.2102),('Coppet',6.1879,46.3173),('Nyon',6.236,46.3843),('Gland',6.2691,46.42),('Rolle',6.3364,46.4628),('Allaman',6.3997,46.4758),('Morges',6.494,46.5111),('Renens',6.5789,46.537),('Lausanne',6.6292,46.517)],
 'toulouse':[('Toulouse-Matabiau',1.45421,43.61143),('Toulouse-Saint-Agne',1.45031,43.57963),('Galliéni-Cancéropôle',1.41965,43.57294),('Saint-Cyprien-Arènes',1.41743,43.59393),('Le TOEC',1.40171,43.59551),('Lardenne',1.38405,43.59662),('Saint-Martin-du-Touch',1.37187,43.59978),('Les Ramassiers',1.35297,43.60254),('Colomiers',1.33389,43.60356),('Colomiers-Lycée-International',1.31409,43.61635),('Pibrac',1.28945,43.62151),('Brax-Léguevin',1.23653,43.61493)]}[LINE]
EPSG,E0,N0,FAR=P['epsg'],P['e0'],P['n0'],P['far']
T=Transformer.from_crs(4326,EPSG,always_xy=True)
MID=dict(geneva=372,toulouse=140)[LINE] # a height for where nothing is known
# Where the laser saw a bridge's valley or the roof over a cutting instead of the rails: from, to in metres
GAPS=dict(geneva=[],toulouse=[(985,1015),(1145,1170),(1470,1630),(1725,1750),(1965,1990),(2665,2790),(3020,3080),(3370,3445),(3535,3575),(4250,4310),(4850,4955),(5290,5345),(5440,5665),(5945,6275),(6575,6775),(10655,10785),(11265,11290),(11650,11745),(12005,12035),(13400,13455),(14805,14830),(15130,15175),(15530,15565),(16800,16840),(17670,17850),(18455,18485),(18505,18560),(18925,18955),(19300,19345),(21815,21855),(25240,25265)])[LINE]
G=os.path.join(HERE,'..','raw' if LINE=='geneva' else 'raw-'+LINE,'') # the raw downloads go here
DATA=os.path.join(HERE,'..','public','data',LINE,'')
def en(c): c=np.asarray(c,float); e,n=T.transform(c[:,0],c[:,1]); return np.c_[e,n]
