"""Per-destination atmosphere, water, wind, particles and camera response. Each tuned to that world's air and sun."""
ENVS = {
 'iceland': dict(sun=(60, 11), wind=0., halo=.30, ev=-1.15, wb=(.985, 1., 1.03), sat=1.15, contrast=1.14,
    fog=[dict(dens=.000065, h0=0, hf=700, bank=0, bh0=0, bhf=1, bscale=1, vel=(0, 0, 0), col=(.62, .74, .93), sunc=(.9, .74, .55), g=.72, maxd=16000, warpn=0),            # cold, dry, very clear air
         dict(dens=.0, h0=0, hf=1, bank=.055, bh0=0., bhf=.9, bscale=5.5, vel=(6.5, -2.2, .2), col=(.72, .82, .95), sunc=(1.1, .9, .68), g=.7, maxd=420, warpn=0)],            # ground drift streaming past the ankles
    part=[dict(n=2600, box=16, size=.0042, bright=(1.5, 1.55, 1.7), vel=(4.6, -1.6, -.55), turb=.22, alpha=.75, glow=5.), dict(n=900, box=5, size=.0026, bright=(1.5, 1.55, 1.7), vel=(3.6, -1.2, -.5), turb=.15, alpha=.6, glow=9.)]),
 'florida': dict(sun=(104, 22), wind=.9, ev=0.37, wb=(1.05, 1., .93), sat=1.28, contrast=1.36,
    water=dict(zw=-.35, amp=.0015, scale=1.1, rough=.05, flow=(.05, .01), absorb=(3.6, 5.2, 8.), scat=(.040, .027, .011), caust=.5, sunc=(6., 5., 3.6), fres=.02, foam=0),                       # tannin-stained blackwater
    fog=[dict(dens=.0011, h0=-.35, hf=45, bank=0, bh0=0, bhf=1, bscale=1, vel=(0, 0, 0), col=(.74, .78, .80), sunc=(1.3, 1.1, .8), g=.62, maxd=2500, warpn=0),                                   # humid subtropical haze
         dict(dens=0., h0=0, hf=1, bank=.024, bh0=-.35, bhf=1.0, bscale=8., vel=(.35, .12, .04), col=(.86, .87, .86), sunc=(1.5, 1.28, .95), g=.6, maxd=140, warpn=0)],                              # morning mist lifting off the slough
    part=[dict(n=260, box=9, size=.0045, bright=(1.9, 1.7, 1.2), vel=(.06, .03, .01), turb=.35, alpha=.55, glow=6.)]),                                                                            # midges and pollen in the sun
 'devonian': dict(evk=[(-9, 0.), (11.2, 0.), (13.4, .55), (18.5, .55), (20.6, 0.), (40, 0.)], sun=(-62, 43), wind=.35, ev=.18, wb=(1.01, 1., .985), sat=1.3, contrast=1.3,
    water=dict(zw=-.24, amp=.0022, scale=1.6, rough=.05, flow=(.03, -.05), absorb=(.42, .10, .075), scat=(.006, .135, .118), caust=1.7, sunc=(7., 6.8, 6.3), fres=.02, foam=0),                # cold, clear, unpolluted sea
    fog=[dict(dens=.00016, h0=-.3, hf=300, bank=0, bh0=0, bhf=1, bscale=1, vel=(0, 0, 0), col=(.72, .86, 1.0), sunc=(.9, .88, .82), g=.55, maxd=9000, warpn=0)],
    part=[dict(n=120, box=9, size=.0022, bright=(1.2, 1.2, 1.15), vel=(1.2, .3, .02), turb=.2, alpha=.35, glow=2.)]),                                                                             # fine quartz dust on the sea breeze; no insects yet filling this air
 'future': dict(aureole=(1., (1.6, 1.32, .98)), sun=(14, 29), wind=0., ev=-.38, wb=(1.02, 1., .95), sat=1.30, contrast=1.34, shimmer=7., disc=(.30, (60, 46, 30), .10),
    water=dict(zw=-.10, amp=.0007, scale=.5, rough=.02, flow=(.02, .01), absorb=(1.1, 7.5, 6.0), scat=(.42, .105, .115), caust=.1, sunc=(7., 5.6, 4.), fres=.022, foam=0),                         # viscous, near-saturated brine tinted by halophiles
    fog=[dict(dens=.000125, h0=-.1, hf=900, bank=0, bh0=0, bhf=1, bscale=1, vel=(0, 0, 0), col=(.98, .66, .44), sunc=(1.5, 1.1, .74), g=.68, maxd=14000, warpn=0),
         dict(dens=0., h0=0, hf=1, bank=.010, bh0=-.1, bhf=5., bscale=30., vel=(1.1, .3, .12), col=(1.0, .76, .56), sunc=(1.7, 1.25, .85), g=.6, maxd=900, warpn=0)],                                  # vapour steaming off hot brine
    part=[dict(n=420, box=12, size=.0030, bright=(1.5, 1.15, .82), vel=(1.5, .35, .05), turb=.3, alpha=.4, glow=4.)]),                                                                             # salt dust
 'brooklyn': dict(specks=True, sun=(113, 19), wind=.7, ev=.66, wb=(1.05, 1., .93), sat=1.26, contrast=1.30,
    water=dict(zw=-1.9, amp=.010, scale=.42, rough=.07, flow=(.35, .12), absorb=(1.1, .62, .80), scat=(.040, .070, .062), caust=.1, sunc=(6., 5., 3.6), fres=.02, foam=0),                       # estuary water, clear by harbour standards: oysters filter it
    fog=[dict(dens=.00020, h0=-1.9, hf=260, bank=0, bh0=0, bhf=1, bscale=1, vel=(0, 0, 0), col=(.80, .79, .78), sunc=(1.35, 1.08, .74), g=.6, maxd=9000, warpn=0)],                              # humid, clean marine haze
    part=[dict(n=160, box=10, size=.0036, bright=(1.9, 1.7, 1.3), vel=(.5, .15, .03), turb=.35, alpha=.5, glow=5.)]),                                                                             # drifting seed fluff
}
