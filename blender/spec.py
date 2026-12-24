"""The building in numbers. Measured from the architect's film (docs/SOURCES.md), so proportions are the film's and metres an estimate.

Frame: x across the front (0 = middle, + = courtyard side), y away from AB Road, z up, forecourt at 0.
The page uses X = x, Y = z, Z = -y.
"""
# ---- floor levels (finished floor)
# the film's storeys are a little low to walk through, so level 1 sits lower and the office block 0.55 m higher than drawn
PARK, G, L1, L2, L3 = -1.0, 2.25, 5.75, 8.95, 12.7
F0, FH = 16.25, 3.6                      # office floor 4 and floor to floor
OFFICE = {n: F0 + (n - 4) * FH for n in range(4, 9)}
ROOF = F0 + 5 * FH                       # 34.25
TOP = ROOF + 0.7                         # top of the frame round the office block
BELLY = 15.8                             # underside of the office block
LOUNGE = 18.2

# ---- dark bands (bottom, top)
BAND1 = (4.55, 5.9)                      # edge of level 1, courtyard side
BAND2 = (7.95, 9.6)                      # over the glass
BAND3 = (12.15, 13.8)                    # podium terrace edge

# ---- lines across (x)
LEFT = -14.5                             # blank side of the building
def glass_x(z): return 3.65 - 0.2233 * (z - BELLY)          # the leaning office glass
def wing_x(z): return 11.25 + 0.2033 * (z - BELLY)          # the far wing's end wall, leaning out
B2R, B3R = 15.5, 14.5                    # right ends of the bands (0.3 further out at their lower edge)
SHOP_X, WALK_X = -0.1, 2.95              # shopfronts and the edge of the open corridor
PASS0, PASS1 = (5.75, 9.6), (4.65, 8.1)  # passage at the floor, at the band
BASE_X = 17.95                           # outer face of the pale planter base
WALL_X = 22.6                            # boundary wall, inner face
LAWN = (6.5, 21.5, 36.1, 59.0)           # x0, x1, y0, y1
WELLS = [(2.95, 6.5, 33.4, 63.0), (6.5, 17.1, 59.0, 63.0), (6.5, 16.0, 33.4, 36.1)]   # open down to the parking
DECKS = [(2.95, 6.5, 50.2, 55.2), (11.6, 14.6, 33.4, 36.1), (9.4, 12.6, 59.0, 63.0)]   # timber bridges over them
CORE_X, CORE_Y = (-14.2, -11.9), (21.5, 32.0)   # lifts and stairs, all the way up
RIBBON = (0.65, 2.1)                     # window band above each office floor
LEDGE = 0.6                              # how far the pale frame stands out from the leaning glass

# ---- lines in depth (y)
FRONT2, FRONT3 = -1.9, 0.0               # front faces of the two bands
GLASS_Y = -1.2                           # shopfront glass to the street
BACK = 32.0                              # end of the front wing, start of the courtyard
WING0, WING1 = 64.7, 75.4
STEPS = (1.5, 14.6, -6.0, -3.0)          # x0, x1, foot, top
KERB = -12.7
BAYS = [33.3 + 3.9 * i for i in range(9)]   # shop walls along the courtyard

# ---- the lounge box
LNG = dict(y0=8.6, y1=21.45, xi=5.3, xo=17.0, floor=(17.7, 18.2), roof_in=21.4, roof_out=24.0)
CORE = (6.4, 10.2, 13.1, 17.4)           # its dark leg: x0, x1, y0, y1
COLUMNS = [2.6, 13.4, 24.2, 30.9, 41.9, 52.7, 63.6]
COL_X = (-8.4, 0.2)

# ---- ground-floor units on the street: (id, x0, x1 at the floor, y0, y1)
STREET = [('G-01', -13.6, 5.75, GLASS_Y, 21.0), ('G-02', 9.6, 15.2, GLASS_Y, 29.5)]
