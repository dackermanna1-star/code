"""Business categories. The index is stored in the tiles and mirrored in web/src/poi.js."""
KINDS = ['generic', 'convenience', 'supermarket', 'restaurant', 'ramen', 'sushi', 'izakaya', 'cafe', 'fastfood', 'bar', 'pharmacy', 'hair', 'bank', 'post', 'hotel', 'karaoke',
         'clinic', 'dentist', 'juku', 'clothes', 'electronics', 'books', 'laundry', 'police', 'fire', 'fuel', 'estate', 'bicycle', 'florist', 'bakery', 'beauty', 'office', 'school',
         'temple', 'shrine', 'public', 'yakiniku', 'curry', 'soba', 'sweets', 'variety', 'car', 'mobile', 'liquor', 'optician', 'game', 'theatre', 'gym', 'department', 'station', 'parking', 'toilet', 'museum', 'massage', 'greengrocer', 'butcher', 'fish', 'kindergarten', 'care', 'embassy', 'rental']
I = {k: i for i, k in enumerate(KINDS)}
SHOP = dict(convenience='convenience', supermarket='supermarket', hairdresser='hair', clothes='clothes', shoes='clothes', bag='clothes', fashion='clothes', fabric='clothes', tailor='clothes', jewelry='clothes', watches='clothes',
            electronics='electronics', computer='electronics', hifi='electronics', camera='electronics', video_games='game', toys='game', hobby='game', books='books', music='books', stationery='books', laundry='laundry', dry_cleaning='laundry',
            estate_agent='estate', bicycle='bicycle', florist='florist', bakery='bakery', confectionery='sweets', pastry='sweets', chocolate='sweets', ice_cream='sweets', tea='sweets', beauty='beauty', cosmetics='beauty', perfumery='beauty', nail_salon='beauty',
            chemist='pharmacy', medical_supply='pharmacy', variety_store='variety', second_hand='variety', gift='variety', interior_decoration='variety', houseware='variety', furniture='variety', doityourself='variety', hardware='variety', kitchen='variety',
            car='car', car_repair='car', car_parts='car', motorcycle='car', tyres='car', mobile_phone='mobile', alcohol='liquor', wine='liquor', beverages='liquor', optician='optician', department_store='department', mall='department',
            massage='massage', greengrocer='greengrocer', farm='greengrocer', butcher='butcher', seafood='fish', deli='butcher', rental='rental', travel_agency='office', ticket='office', lottery='variety', pawnbroker='variety', coffee='cafe', tobacco='variety')
AMEN = dict(cafe='cafe', fast_food='fastfood', bar='bar', pub='izakaya', nightclub='bar', stripclub='bar', biergarten='bar', pharmacy='pharmacy', bank='bank', atm='bank', bureau_de_change='bank', post_office='post', karaoke_box='karaoke', clinic='clinic', doctors='clinic',
            hospital='clinic', dentist='dentist', veterinary='clinic', prep_school='juku', language_school='juku', driving_school='juku', music_school='juku', school='school', college='school', university='school', kindergarten='kindergarten', childcare='kindergarten',
            police='police', fire_station='fire', fuel='fuel', charging_station='parking', townhall='public', courthouse='public', library='public', community_centre='public', public_building='public', arts_centre='museum', theatre='theatre', cinema='theatre',
            social_facility='care', nursing_home='care', embassy='embassy', ice_cream='sweets', internet_cafe='karaoke', gambling='game', casino='game', love_hotel='hotel', studio='office', coworking_space='office', car_rental='rental', bicycle_rental=None, parking='parking',
            toilets='toilet', food_court='restaurant', public_bath='care', events_venue='theatre', conference_centre='public', exhibition_centre='public')
CUIS = (('ramen', 'ramen'), ('noodle', 'ramen'), ('chinese', 'ramen'), ('sushi', 'sushi'), ('seafood', 'sushi'), ('soba', 'soba'), ('udon', 'soba'), ('yakiniku', 'yakiniku'), ('korean', 'yakiniku'), ('barbecue', 'yakiniku'), ('steak', 'yakiniku'), ('curry', 'curry'), ('indian', 'curry'),
        ('izakaya', 'izakaya'), ('yakitori', 'izakaya'), ('coffee', 'cafe'), ('burger', 'fastfood'), ('beef_bowl', 'fastfood'), ('gyudon', 'fastfood'), ('pizza', 'fastfood'))


def classify(p):
    s, a = p.get('shop'), p.get('amenity')
    if a == 'place_of_worship': return I['temple'] if p.get('religion') == 'buddhist' else I['shrine'] if p.get('religion') == 'shinto' else I['public']
    if s and s not in ('vacant', 'no'): return I[SHOP.get(s, 'generic')]
    if a == 'restaurant' or (a in ('fast_food', 'pub') and p.get('cuisine')):
        c = p.get('cuisine', '')
        for k, v in CUIS:
            if k in c: return I[v]
        return I['restaurant' if a == 'restaurant' else 'izakaya' if a == 'pub' else 'fastfood']
    if a in AMEN: return None if AMEN[a] is None else I[AMEN[a]]
    if p.get('tourism') in ('hotel', 'hostel', 'guest_house', 'motel'): return I['hotel']
    if p.get('tourism') in ('museum', 'gallery'): return I['museum']
    if p.get('healthcare'): return I['clinic']
    if p.get('leisure') in ('fitness_centre', 'sports_centre', 'dance'): return I['gym']
    if p.get('leisure') in ('adult_gaming_centre', 'amusement_arcade', 'bowling_alley'): return I['game']
    if p.get('office') == 'estate_agent': return I['estate']
    if p.get('office') or p.get('craft'): return I['office']
    return None
