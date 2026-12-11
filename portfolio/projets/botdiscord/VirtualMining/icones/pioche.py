# Pioche façon Minecraft : tête en arc (épaisse), manche en diagonale, contour automatique.
def gabarit():
    g = [['.'] * 16 for _ in range(16)]
    def mettre(r, c, ch):
        if 0 <= r < 16 and 0 <= c < 16: g[r][c] = ch
    # Manche (2 px de large) de bas-gauche vers la tête
    for r in range(5, 15):
        mettre(r, 15 - r, 'w'); mettre(r, 16 - r, 'v')
    # Bras du haut de la tête, puis son symétrique (r, c) -> (15 - c, 15 - r) pour le bras de droite
    haut = [(2, 4, 10, '4'), (3, 2, 11, '3'), (4, 2, 3, '2'), (4, 7, 12, '2')]
    droite = {'4': '3', '3': '2', '2': '1'}
    for r, a, b, ch in haut:
        for c in range(a, b + 1):
            mettre(r, c, ch)
            mettre(15 - c, 15 - r, droite[ch])
    for r, c in [(3, 12), (2, 11)]: mettre(r, c, '4')  # coin arrondi
    mettre(2, 5, 'w4'[1])
    # Contour : toute case vide qui touche (4 voisins) une case pleine
    plein = [[g[r][c] != '.' for c in range(16)] for r in range(16)]
    for r in range(16):
        for c in range(16):
            if not plein[r][c] and any(0 <= r + dr < 16 and 0 <= c + dc < 16 and plein[r + dr][c + dc] for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                g[r][c] = 'o'
    return [''.join(x) for x in g]
if __name__ == '__main__':
    print('\n'.join(gabarit()))
