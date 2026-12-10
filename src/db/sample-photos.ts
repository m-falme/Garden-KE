// Sample catalogue photos. Paths match public/images/sample and the listing-photos migration.
// Credits, authors, and licences: public/images/CREDITS.md

export type SampleGalleryImage = { url: string; alt: string };

export type SampleVenuePhotos = {
  slug: string;
  cover_image_url: string;
  cover_image_alt: string;
  gallery: SampleGalleryImage[];
};

export type SampleVendorPhotos = {
  id: string;
  name: string;
  image_url: string;
  image_alt: string;
};

export const sampleVenuePhotos: SampleVenuePhotos[] = [
  {
    "slug": "karen-rose-garden",
    "cover_image_url": "/images/sample/karen-rose-garden-cover.webp",
    "cover_image_alt": "Rose beds in bloom beside a green lawn, with trees behind the garden",
    "gallery": [
      {
        "url": "/images/sample/karen-rose-garden-1.webp",
        "alt": "A rose-covered arch standing over a garden lawn"
      },
      {
        "url": "/images/sample/karen-rose-garden-2.webp",
        "alt": "Coral and pink roses in a sunny garden bed"
      },
      {
        "url": "/images/sample/karen-rose-garden-3.webp",
        "alt": "Pale pink roses growing on a brick garden wall"
      }
    ]
  },
  {
    "slug": "kiambu-road-lawn",
    "cover_image_url": "/images/sample/kiambu-road-lawn-cover.webp",
    "cover_image_alt": "A wide lawn with paths and trees, and people sitting out in the sun",
    "gallery": [
      {
        "url": "/images/sample/kiambu-road-lawn-1.webp",
        "alt": "An open lawn in a leafy garden under a bright sky"
      },
      {
        "url": "/images/sample/kiambu-road-lawn-2.webp",
        "alt": "Two white chairs set on a green lawn beside trees"
      }
    ]
  },
  {
    "slug": "runda-backyard",
    "cover_image_url": "/images/sample/runda-backyard-cover.webp",
    "cover_image_alt": "Wildflowers in a private garden, with a house and warm windows behind",
    "gallery": [
      {
        "url": "/images/sample/runda-backyard-1.webp",
        "alt": "Daylilies growing in front of a wooden garden fence"
      },
      {
        "url": "/images/sample/runda-backyard-2.webp",
        "alt": "A long wooden table and stools on a shaded patio"
      },
      {
        "url": "/images/sample/runda-backyard-3.webp",
        "alt": "A teapot and mug on a wooden table overlooking a green garden"
      }
    ]
  },
  {
    "slug": "syokimau-courtyard",
    "cover_image_url": "/images/sample/syokimau-courtyard-cover.webp",
    "cover_image_alt": "A brick courtyard with a metal table and chairs among leafy plants",
    "gallery": [
      {
        "url": "/images/sample/syokimau-courtyard-1.webp",
        "alt": "A brick path through a flower garden leading to a white arch"
      },
      {
        "url": "/images/sample/syokimau-courtyard-2.webp",
        "alt": "A pale pink rose in bloom, with buds beside it"
      }
    ]
  },
  {
    "slug": "lavington-jacaranda-garden",
    "cover_image_url": "/images/sample/lavington-jacaranda-garden-cover.webp",
    "cover_image_alt": "Jacaranda branches covered in purple blossom against a clear sky",
    "gallery": [
      {
        "url": "/images/sample/lavington-jacaranda-garden-1.webp",
        "alt": "A dense bed of purple flowers in a garden"
      },
      {
        "url": "/images/sample/lavington-jacaranda-garden-2.webp",
        "alt": "A butterfly on purple flowers in a garden bed"
      }
    ]
  },
  {
    "slug": "ngong-hills-view-lawn",
    "cover_image_url": "/images/sample/ngong-hills-view-lawn-cover.webp",
    "cover_image_alt": "Golden grassland and rounded hills under a late-day sky",
    "gallery": [
      {
        "url": "/images/sample/ngong-hills-view-lawn-1.webp",
        "alt": "People sharing a meal outdoors, with hills on the horizon"
      },
      {
        "url": "/images/sample/ngong-hills-view-lawn-2.webp",
        "alt": "Fallen leaves scattered across a green lawn"
      }
    ]
  }
];

export const sampleVendorPhotos: SampleVendorPhotos[] = [
  {
    "id": "00000000-0000-4000-8000-000000000001",
    "name": "Mtaani Sound Co.",
    "image_url": "/images/sample/mtaani-sound.webp",
    "image_alt": "A DJ at a microphone and mixer, with stage light through the haze"
  },
  {
    "id": "00000000-0000-4000-8000-000000000002",
    "name": "Savannah PA and DJ",
    "image_url": "/images/sample/savannah-pa-dj.webp",
    "image_alt": "A hand on a DJ deck, with the jog wheels lit"
  },
  {
    "id": "00000000-0000-4000-8000-000000000003",
    "name": "Choma Masters Catering",
    "image_url": "/images/sample/choma-masters.webp",
    "image_alt": "Grilled meat on a charcoal grill"
  },
  {
    "id": "00000000-0000-4000-8000-000000000004",
    "name": "Jiko Fresh Catering",
    "image_url": "/images/sample/jiko-fresh.webp",
    "image_alt": "Vegetable and meat skewers cooking over a small grill"
  },
  {
    "id": "00000000-0000-4000-8000-000000000005",
    "name": "Kuvuma Lens Photography",
    "image_url": "/images/sample/kuvuma-lens.webp",
    "image_alt": "A photographer holding a camera up to take a picture outdoors"
  }
];
