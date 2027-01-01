"""Per-destination atmosphere, water, wind, particles and camera response. Each tuned to that world's air and sun."""
ENVS = {
 'iceland': dict(sun=(60, 11), wind=0., halo=.30, ev=-1.15, wb=(.985, 1., 1.03), sat=1.15, contrast=1.14,
    fog=[dict(dens=.000065, h0=0, hf=700, bank=0, bh0=0, bhf=1, bscale=1, vel=(0, 0, 0), col=(.62, .74, .93), sunc=(.9, .74, .55), g=.72, maxd=16000, warpn=0),            # cold, dry, very clear air
         dict(dens=.0, h0=0, hf=1, bank=.055, bh0=0., bhf=.9, bscale=5.5, vel=(6.5, -2.2, .2), col=(.72, .82, .95), sunc=(1.1, .9, .68), g=.7, maxd=420, warpn=0)],            # ground drift streaming past the ankles
    part=[dict(n=2600, box=16, size=.0042, bright=(1.5, 1.55, 1.7), vel=(4.6, -1.6, -.55), turb=.22, alpha=.75, glow=5.), dict(n=900, box=5, size=.0026, bright=(1.5, 1.55, 1.7), vel=(3.6, -1.2, -.5), turb=.15, alpha=.6, glow=9.)]),
 'florida': dict(sun=(104, 22), wind=.9, ev=-.05, wb=(1.05, 1., .93), sat=1.2, contrast=1.10,
    water=dict(zw=-.35, amp=.0015, scale=1.1, rough=.05, flow=(.05, .01), absorb=(3.6, 5.2, 8.), scat=(.040, .027, .011), caust=.5, sunc=(6., 5., 3.6), fres=.02, foam=0),                       # tannin-stained blackwater
    fog=[dict(dens=.0011, h0=-.35, hf=45, bank=0, bh0=0, bhf=1, bscale=1, vel=(0, 0, 0), col=(.74, .78, .80), sunc=(1.3, 1.1, .8), g=.62, maxd=2500, warpn=0),                                   # humid subtropical haze
         dict(dens=0., h0=0, hf=1, bank=.024, bh0=-.35, bhf=1.0, bscale=8., vel=(.35, .12, .04), col=(.86, .87, .86), sunc=(1.5, 1.28, .95), g=.6, maxd=140, warpn=0)],                              # morning mist lifting off the slough
    part=[dict(n=260, box=9, size=.0045, bright=(1.9, 1.7, 1.2), vel=(.06, .03, .01), turb=.35, alpha=.55, glow=6.)]),                                                                            # midges and pollen in the sun
}
