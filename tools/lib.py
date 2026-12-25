import numpy as np, pyarrow.parquet as pq
from pyproj import Transformer
T=Transformer.from_crs(4326,2056,always_xy=True)
import os; G=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','raw','') # the raw downloads go here
def en(c): c=np.asarray(c,float); e,n=T.transform(c[:,0],c[:,1]); return np.c_[e,n]
