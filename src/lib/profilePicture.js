export function createProfilePictureDataUrl(file) {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return Promise.reject(new Error('Choose a JPEG, PNG, or WebP image.'));
  }
  if (file.size > 10 * 1024 * 1024) {
    return Promise.reject(new Error('Profile picture files must be 10 MB or smaller.'));
  }

  return new Promise((resolve, reject) => {
    const imageUrl = URL.createObjectURL(file);
    const image = new Image();
    const releaseImageUrl = () => URL.revokeObjectURL(imageUrl);

    image.onload = () => {
      try {
        const scale = Math.min(1, 512 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Unable to process this profile picture.');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const profilePicture = canvas.toDataURL('image/jpeg', 0.82);
        const encodedImage = profilePicture.split(',')[1] || '';
        const paddingLength = encodedImage.endsWith('==') ? 2 : encodedImage.endsWith('=') ? 1 : 0;
        const imageSize = Math.floor(encodedImage.length * 3 / 4) - paddingLength;
        if (imageSize > 1024 * 1024) {
          throw new Error('The processed profile picture must be no larger than 1 MB.');
        }
        releaseImageUrl();
        resolve(profilePicture);
      } catch (error) {
        releaseImageUrl();
        reject(error);
      }
    };
    image.onerror = () => {
      releaseImageUrl();
      reject(new Error('Unable to read this image file.'));
    };
    image.src = imageUrl;
  });
}
