[← Documentation](../../README.md) · [↑ Schémas électroniques](../README.md)

# Caméras, switchs PoE et câblage réseau

Toutes les caméras sont reliées par un seul câble réseau (RJ45) chacune : il porte les images et le courant (PoE, « Power over Ethernet »). Les câbles arrivent sur deux switchs PoE, reliés à la box, comme le mini PC.

## Ce qui est branché

```mermaid
flowchart LR
  subgraph p_box["<b>Freebox</b><br/>192.168.1.254"]
    n_box_sw1(["●"])
    n_box_sw2(["●"])
    n_box_mini(["●"])
  end
  subgraph p_mini["<b>Mini PC</b><br/>ACEMAGIC K1 · mini.local"]
    n_mini_box(["●"])
  end
  subgraph p_sw1["<b>Switch PoE 1 · ES208GP</b><br/>192.168.1.33"]
    n_sw1_up(["●"])
    n_sw1_p3(["P3"])
    n_sw1_p4(["P4"])
    n_sw1_p7(["P7"])
    n_sw1_p8(["P8"])
  end
  subgraph p_sw2["<b>Switch PoE 2 · ES208GP</b><br/>192.168.1.143"]
    n_sw2_up(["●"])
    n_sw2_a(["●"])
    n_sw2_b(["●"])
    n_sw2_c(["●"])
    n_sw2_d(["●"])
  end
  subgraph p_cam_ext["<b>Volière ext.</b><br/>RLC-810A<br/>port 3"]
    n_cam_ext_in(["●"])
  end
  subgraph p_cam_int["<b>Volière int.</b><br/>RLC-810A<br/>port 4"]
    n_cam_int_in(["●"])
  end
  subgraph p_cam_jardin["<b>Salon jardin</b><br/>RLC-810A<br/>port 7"]
    n_cam_jardin_in(["●"])
  end
  subgraph p_cam_toit["<b>Volière toit</b><br/>RLC-810A<br/>port 8"]
    n_cam_toit_in(["●"])
  end
  subgraph p_cam_potager["<b>Potager</b><br/>RLC-811A zoom<br/>switch 2"]
    n_cam_potager_in(["●"])
  end
  subgraph p_cam_pinv["<b>Pommier inv.</b><br/>RLC-810A<br/>switch 2"]
    n_cam_pinv_in(["●"])
  end
  subgraph p_cam_pommier["<b>Pommier</b><br/>RLC-811A zoom<br/>switch 2"]
    n_cam_pommier_in(["●"])
  end
  subgraph p_cam_portail["<b>Portail</b><br/>RLC-811A zoom<br/>switch 2"]
    n_cam_portail_in(["●"])
  end
  n_box_mini ---|"Box → mini PC (RJ45)"| n_mini_box
  n_box_sw1 ---|"Box → switch 1 (RJ45)"| n_sw1_up
  n_box_sw2 ---|"Box → switch 2 (RJ45)"| n_sw2_up
  n_sw1_p3 ---|"Port 3 → volière extérieur (PoE)"| n_cam_ext_in
  n_sw1_p4 ---|"Port 4 → volière intérieur (PoE)"| n_cam_int_in
  n_sw1_p7 ---|"Port 7 → salon de jardin (PoE)"| n_cam_jardin_in
  n_sw1_p8 ---|"Port 8 → volière toit (PoE)"| n_cam_toit_in
  n_sw2_a ---|"Switch 2 → potager (PoE)"| n_cam_potager_in
  n_sw2_b ---|"Switch 2 → pommier inversé (PoE)"| n_cam_pinv_in
  n_sw2_c ---|"Switch 2 → pommier (PoE)"| n_cam_pommier_in
  n_sw2_d ---|"Switch 2 → portail (PoE)"| n_cam_portail_in
  classDef pin fill:#fff,stroke:#555,color:#000
  class n_box_sw1,n_box_sw2,n_box_mini,n_mini_box,n_sw1_up,n_sw2_up,n_sw1_p3,n_sw1_p4,n_sw1_p7,n_sw1_p8,n_sw2_a,n_sw2_b,n_sw2_c,n_sw2_d,n_cam_ext_in,n_cam_int_in,n_cam_jardin_in,n_cam_toit_in,n_cam_potager_in,n_cam_pinv_in,n_cam_pommier_in,n_cam_portail_in pin
```

- Un câble RJ45 par caméra : les images et le courant (PoE)
- Ports du switch 2 : réglés dans la configuration (SWITCH2_PORTS)

- **Freebox** (`192.168.1.254`) : internet, Wi-Fi, VPN. Le mini PC et les deux switchs y sont branchés en RJ45.
- **Mini PC** (ACEMAGIC K1, `mini.local`) : la pile de la maison (enregistreur, House Sync, House API). Il lit les caméras par le réseau et commande le PoE des switchs.
- **Switch PoE 1** : TP-Link ES208GP, `192.168.1.33`, 8 ports dont les ports PoE alimentent les caméras.
- **Switch PoE 2** : même modèle, `192.168.1.143`, pour les quatre caméras suivantes.

## Les caméras et leurs ports

| Caméra | Modèle | Switch | Port |
|---|---|---|---|
| voliere-exterieur | Reolink RLC-810A | 1 | 3 |
| voliere-interieur | Reolink RLC-810A | 1 | 4 |
| salon-de-jardin | Reolink RLC-810A | 1 | 7 |
| voliere-toit | Reolink RLC-810A | 1 | 8 |
| potager | Reolink RLC-811A (zoom optique) | 2 | dans `SWITCH2_PORTS` |
| pommier-inverse | Reolink RLC-810A | 2 | dans `SWITCH2_PORTS` |
| pommier | Reolink RLC-811A (zoom optique) | 2 | dans `SWITCH2_PORTS` |
| portail | Reolink RLC-811A (zoom optique) | 2 | dans `SWITCH2_PORTS` |

Les ports du switch 1 sont ceux de la configuration par défaut (`SWITCH_PORTS`). Ceux du switch 2 se règlent dans la configuration du mini PC (`SWITCH2_PORTS`, sous la forme `caméra:port`) : la page [Caméras et PoE](../../2-cameras/cameras-poe/README.md) les montre. Si une caméra change de port, il faut changer ce réglage aussi, sinon la WebApp coupe le mauvais port.

## L’alimentation

- Chaque switch a son bloc secteur ; il fournit jusqu’à **64 W** au total pour ses ports PoE, et jusqu’à 30 W par port (classe 4).
- Une RLC-810A ou une RLC-811A ne demande qu’une partie de cela : la page de chaque switch (PoE Config) affiche en direct la puissance, le courant et la tension de chaque port, et la WebApp les reprend.
- **Couper le PoE d’un port éteint la caméra** ; l’enregistreur réessaie tout seul jusqu’au retour du courant. C’est le bouton de la [page d’une caméra](../../4-applications/webapp/webapp-camera/README.md).

## Le montage

1. Un câble RJ45 de la box vers un port du switch, un autre vers le mini PC.
2. Chaque caméra sur un port PoE du switch, avec un seul câble RJ45 (pas de bloc secteur à la caméra).
3. Réserve l’adresse de chaque caméra dans la Freebox (bail DHCP statique) : le mini PC les trouve par leur adresse.
4. Note le port de chaque caméra dans la configuration (`SWITCH_PORTS` ou `SWITCH2_PORTS`), puis redéploie l’API.
5. Vérifie dans la WebApp que la caméra est alimentée et que son direct démarre.

## Le pilotage par House

- House API ouvre la page web du switch avec son **compte admin** (le mot de passe est dans la configuration du mini PC, jamais dans le dépôt) et active ou coupe le PoE d’un port.
- Pas d’API officielle : l’API imite la page web du firmware 1.0.1 des switchs. Une mise à jour du firmware du switch peut casser cette commande.
- Le switch 2 parle en HTTPS avec un certificat auto-signé : House vérifie son empreinte (`SWITCH2_FINGERPRINT`) avant d’envoyer quoi que ce soit.
- Après un refus de connexion, House attend 1 minute avant de réessayer, pour que le switch ne verrouille pas le compte. Le switch refuse aussi les connexions quand trop de sessions s’empilent : jamais deux programmes en même temps sur sa page.
- Une caméra connue mais branchée sur aucun port réglé s’affiche sans mesure : seul son flux dit si elle marche, et elle ne se pilote pas.

## Pièges

- **PoE Auto Recovery** (page PoE du switch) : si on l’active, l’adresse à surveiller doit être exactement celle de la caméra du port, sinon le switch la redémarre sans fin.
- Une caméra qui ne démarre pas sur un long câble : essaie d’abord un autre câble (c’est arrivé avec la deuxième caméra).
- Au premier branchement, une Reolink n’ouvre que peu de services réseau : il faut la régler (compte, flux) avant que l’enregistreur la voie ; voir [Réglages des caméras](../../2-cameras/cameras-reglages/README.md).
- Plan d’ensemble du réseau et des adresses : [Réseau et adresses](../../1-vue-ensemble/reseau/README.md).

---

Précédente : [Boîtier volet + clim](../elec-volet-clim/README.md) · Suivante : [Déploiement](../../6-exploitation/deploiement/README.md)
