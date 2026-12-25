"""Shared 0.05-degree CONUS grid used by every range layer."""
import numpy as np, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
W, S, E, N, D = -124.9, 24.3, -66.9, 49.5, 0.05
NX, NY = round((E-W)/D), round((N-S)/D)
LON = W + D*(np.arange(NX)+.5); LAT = N - D*(np.arange(NY)+.5)
XX, YY = np.meshgrid(LON, LAT)
CONUS = {'AL','AZ','AR','CA','CO','CT','DE','DC','FL','GA','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'}
