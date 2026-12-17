"""The shared material set. Colours are the site's tokens or mixes of them (lib.TOKENS);
skin and hair are the only natural colours, used on the character."""

from lib import T, material, mix_hex

# Derived surfaces: mixes of approved tokens only.
CERAMIC = '#ECEEEA'                         # paper, a touch darker so the base reads on the page
PLINTH = mix_hex(T['paper'], T['silver'], 0.30)
SHELL = mix_hex(T['paper'], T['silver'], 0.42)
SHELL_LIGHT = mix_hex(T['paper'], T['silver'], 0.18)
NAVY_DEEP = mix_hex(T['navy'], T['graphite'], 0.35)
NAVY_SOFT = mix_hex(T['navy'], T['steel'], 0.35)
BELT = mix_hex(T['graphite'], T['navy'], 0.30)
LAPTOP = mix_hex(T['steel'], T['navy'], 0.55)
PANTS = mix_hex(T['navy'], T['graphite'], 0.45)
CLOUD = mix_hex(T['sky'], T['navy'], 0.12)
GLASS = mix_hex(T['navy'], T['graphite'], 0.55)


def all_materials():
    return {
        'ceramic': material('Ceramic', CERAMIC, rough=0.62, spec=0.35),
        'plinth': material('Plinth', PLINTH, rough=0.6, spec=0.35),
        'shell': material('Shell', SHELL, rough=0.42, spec=0.45, coat=0.25, coat_rough=0.35),
        'shellLight': material('ShellLight', SHELL_LIGHT, rough=0.45, spec=0.45, coat=0.2, coat_rough=0.35),
        'navy': material('Navy', T['navy'], rough=0.44, metal=0.05, spec=0.5, coat=0.3, coat_rough=0.3),
        'navyDeep': material('NavyDeep', NAVY_DEEP, rough=0.5, metal=0.05, spec=0.45),
        'navySoft': material('NavySoft', NAVY_SOFT, rough=0.45, metal=0.05, spec=0.45),
        'steel': material('Steel', T['steel'], rough=0.42, metal=0.25, spec=0.5),
        'metal': material('Metal', T['silver'], rough=0.3, metal=0.85, spec=0.5),
        'metalDark': material('MetalDark', T['steel'], rough=0.34, metal=0.8, spec=0.5),
        'belt': material('Belt', BELT, rough=0.82, spec=0.25),
        'package': material('Package', '#EFF1ED', rough=0.66, spec=0.35),
        'label': material('Label', '#F7F8F5', rough=0.5, spec=0.4),
        'glyph': material('Glyph', T['navy'], rough=0.5, spec=0.4),
        'glow': material('Glow', T['sky'], rough=0.35, emission='#CFE6F3', strength=4.0),
        'screen': material('Screen', '#13232E', rough=0.25, spec=0.6, emission='#13232E', strength=0.0),
        'glass': material('Glass', GLASS, rough=0.18, spec=0.7),
        'cloud': material('Cloud', CLOUD, rough=0.38, spec=0.4, alpha=0.9, emission=T['sky'], strength=0.15),
        'skin': material('Skin', '#D6A585', rough=0.55, spec=0.35),
        'hair': material('Hair', '#2A2A2A', rough=0.7, spec=0.3),
        'eye': material('Eye', T['graphite'], rough=0.3, spec=0.5),
        'hoodie': material('Hoodie', T['navy'], rough=0.78, spec=0.3, sheen=0.4),
        'hoodieDeep': material('HoodieDeep', NAVY_DEEP, rough=0.8, spec=0.3, sheen=0.3),
        'pants': material('Pants', PANTS, rough=0.8, spec=0.3, sheen=0.3),
        'shoe': material('Shoe', '#F3F4F1', rough=0.55, spec=0.4),
        'sole': material('Sole', T['silver'], rough=0.6, spec=0.35),
        'laptop': material('Laptop', LAPTOP, rough=0.36, metal=0.55, spec=0.5),
        'key': material('Key', '#E4E7E4', rough=0.5, spec=0.4),
    }


def led(name, base='#3B4B56'):
    """A status light. Its emission is driven by the website at runtime; in Blender it is off."""
    return material(f'LED_{name}', base, rough=0.3, spec=0.6, emission='#9FC6E0', strength=0.0)


def lit_led(name, color, strength=6.0):
    """A status light that glows in Blender renders (icons)."""
    return material(f'LEDon_{name}', color, rough=0.3, spec=0.6, emission=color, strength=strength)
